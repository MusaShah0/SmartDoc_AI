const { ChatGoogleGenerativeAI } = require("@langchain/google-genai");
const { PromptTemplate } = require("@langchain/core/prompts");

const llm = new ChatGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_API_KEY,
    model: "gemini-2.5-flash", 
    temperature: 0, 
});

// 2. IMPLEMENT PROMPT TEMPLATE FOR CONTEXT INJECTION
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

        // EDGE CASE: No relevant chunks found
        if (!contextText) {
            // We mock a stream object (an array) so the controller's "for await" loop doesn't crash!
            const mockStream = [{ content: "I could not find any relevant information in the uploaded documents to answer your question." }];
            return {
                stream: mockStream,
                sourcesUsed: 0,
                citations: []
            };
        }

        // 4. CREATE RAG CHAIN / PIPELINE
        const chain = ragPromptTemplate.pipe(llm);

        // 🌟 CHANGED: We are now using .stream() instead of .invoke()
        const stream = await chain.stream({
            context: contextText,
            question: userQuery
        });

        console.log("✅ LLM stream initiated.");

        // 5. FORMAT CITATION RESPONSE STRUCTURE
        const formattedCitations = retrievedChunks.map((chunk, index) => ({
            id: index + 1,                    // Maps to the [1], [2] in the AI's text
            sourceDocument: chunk.source,      // The original PDF name
            pageNumber: chunk.pageNumber,      // The exact page
            exactSnippet: chunk.text,          // The raw text used
            relevanceScore: chunk.score        // How confident the DB was
        }));

        // 6. CITATION DEDUPLICATION
        const citationsMap = new Map();

        formattedCitations.forEach(citation => {
            const uniqueKey = `${citation.sourceDocument}-page-${citation.pageNumber}`;
            
            if (!citationsMap.has(uniqueKey)) {
                citationsMap.set(uniqueKey, citation);
            } else {
                citationsMap.get(uniqueKey).exactSnippet += `\n\n--- [ Additional excerpt (Score: ${citation.relevanceScore}) ] ---\n\n${citation.exactSnippet}`;
            }
        });

        const uniqueCitations = Array.from(citationsMap.values());

        // 🌟 CHANGED: Removed the hallucination check from here. 
        // 🌟 CHANGED: Returning the raw stream instead of response.content
        return {
            stream: stream,
            sourcesUsed: retrievedChunks.length,
            citations: uniqueCitations      
        };

    } catch (error) {
        console.error("❌ LLM Generation Error:", error.message);
        throw new Error("Failed to generate an answer from the AI provider. Please check your API keys or try again later.");
    }
};

module.exports = { generateAnswer };