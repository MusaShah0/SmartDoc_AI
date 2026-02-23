const { ChatGoogleGenerativeAI } = require("@langchain/google-genai");
const { PromptTemplate } = require("@langchain/core/prompts");

// 1. CONFIGURE THE LLM
// We use GPT-4o (or gpt-4o-mini for cost savings) with a temperature of 0 
// to prevent the AI from "hallucinating" or making up answers outside the context.
const llm = new ChatGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_API_KEY,
    model: "gemini-2.5-flash", // <--- Just 'model' here!
    temperature: 0, 
});
// 2. IMPLEMENT PROMPT TEMPLATE FOR CONTEXT INJECTION
// This strictly instructs the AI to only use the provided document context.
const ragPromptTemplate = PromptTemplate.fromTemplate(`
You are an expert AI assistant tasked with answering questions based ONLY on the provided document context.

Instructions:
- If the answer is not contained within the context below, say "I don't know based on the provided documents."
- Do not use outside knowledge.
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
        // Extract just the text from the Pinecone results and join them into one big string
        const contextText = retrievedChunks
            .map((chunk, index) => `[Source ${index + 1} - Page ${chunk.pageNumber}]: ${chunk.text}`)
            .join("\n\n");

        if (!contextText) {
            return "I could not find any relevant information in the uploaded documents to answer your question.";
        }

        // 4. CREATE RAG CHAIN / PIPELINE
        // Format the prompt with our variables, then pass it to the LLM
        const chain = ragPromptTemplate.pipe(llm);

        // Execute the chain
        const response = await chain.invoke({
            context: contextText,
            question: userQuery
        });

        console.log("✅ LLM successfully generated an answer.");

        return {
            answer: response.content,
            sourcesUsed: retrievedChunks.length
        };

    } catch (error) {
        // 5. ADD ERROR HANDLING FOR API FAILURES
        console.error("❌ LLM Generation Error:", error.message);
        throw new Error("Failed to generate an answer from the AI provider. Please check your API keys or try again later.");
    }
};

module.exports = { generateAnswer };