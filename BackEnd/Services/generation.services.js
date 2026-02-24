const { ChatGoogleGenerativeAI } = require("@langchain/google-genai");
const { PromptTemplate } = require("@langchain/core/prompts");

const llm = new ChatGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_API_KEY,
    model: "gemini-2.5-flash", 
    temperature: 0, 
});

// 2. IMPLEMENT PROMPT TEMPLATE FOR CONTEXT INJECTION
// Notice the new instruction asking the AI to cite its sources!
const ragPromptTemplate = PromptTemplate.fromTemplate(`
You are a strict, expert AI assistant. Your ONLY job is to synthesize answers from the provided document context.

Instructions:
- HALLUCINATION CHECK: If the exact answer is not explicitly stated in the context below, you must reply strictly with: "I don't know based on the provided documents." 
- TRUTHFULNESS: Do not guess, do not infer, and absolutely do not use outside knowledge. 
- CITE YOUR SOURCES: Every single claim you make must be backed up by a citation. Include the Source number in brackets at the end of the sentence (e.g., "This is a fact [1].").
- Keep your answer clear, concise, and professional.

Context from Documents:
{context}

User Question:
{question}

Answer:
`);
const generateAnswer = async (userQuery, retrievedChunks) => {
    try {
        console.log("🧠 Assembling context and prompting the LLM...");

        // 3. BUILD QUERY-CONTEXT FLOW
        const contextText = retrievedChunks
            .map((chunk, index) => `[Source ${index + 1} - Page ${chunk.pageNumber}]: ${chunk.text}`)
            .join("\n\n");

        if (!contextText) {
            return {
                answer: "I could not find any relevant information in the uploaded documents to answer your question.",
                sourcesUsed: 0,
                citations: []
            };
        }

        // 4. CREATE RAG CHAIN / PIPELINE
        const chain = ragPromptTemplate.pipe(llm);

        // Execute the chain
        const response = await chain.invoke({
            context: contextText,
            question: userQuery
        });

        console.log("✅ LLM successfully generated an answer.");

        // 5. FORMAT CITATION RESPONSE STRUCTURE
        // We map over the retrieved chunks to build a clean array of references
        const formattedCitations = retrievedChunks.map((chunk, index) => ({
            id: index + 1,                     // Maps to the [1], [2] in the AI's text
            sourceDocument: chunk.source,      // The original PDF name
            pageNumber: chunk.pageNumber,      // The exact page
            exactSnippet: chunk.text,          // The raw text used
            relevanceScore: chunk.score        // How confident the DB was
        }));

        // 🌟 NEW: IMPLEMENT CITATION DEDUPLICATION
        // We use a Map to group citations by a unique key (Filename + Page Number)
        // If two chunks come from the same page, it will merge them and only keep one reference!
        const citationsMap = new Map();

        formattedCitations.forEach(citation => {
            const uniqueKey = `${citation.sourceDocument}-page-${citation.pageNumber}`;
            
            if (!citationsMap.has(uniqueKey)) {
                // FIRST TIME seeing this page! 
                // Since the array is sorted highest-to-lowest, this is guaranteed to be the highest score.
                // We save it to the map.
                citationsMap.set(uniqueKey, citation);
            } else {
                // We already have a citation for this page (with a higher score).
                // Let's NOT overwrite the score, but let's append the extra text so the user 
                // can see all the text the AI read from this page!
                // A clear markdown-style divider
                citationsMap.get(uniqueKey).exactSnippet += `\n\n--- [ Additional excerpt (Score: ${citation.relevanceScore}) ] ---\n\n${citation.exactSnippet}`;
            }
        });

        const uniqueCitations = Array.from(citationsMap.values());
        if (response.content.includes("I don't know based on the provided documents")) {
            console.warn(`⚠️ [LOGGED FOR REVIEW] AI could not answer query: "${userQuery}"`);
            // Note: In a production app, you could easily save this to MongoDB or a .txt file here!
        }

        return {
            answer: response.content,
            sourcesUsed: retrievedChunks.length,
            citations: uniqueCitations      // Send the clean, deduplicated list!
        };
    } catch (error) {
        console.error("❌ LLM Generation Error:", error.message);
        throw new Error("Failed to generate an answer from the AI provider. Please check your API keys or try again later.");
    }
};

module.exports = { generateAnswer };