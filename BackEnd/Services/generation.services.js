const { ChatGoogleGenerativeAI } = require("@langchain/google-genai");
const { PromptTemplate } = require("@langchain/core/prompts");

const llm = new ChatGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_API_KEY,
    model: "gemini-2.5-flash",
    temperature: 0,
});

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

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Safely extract page number from a chunk.
 * Handles: chunk.pageNumber, chunk.page, chunk.metadata.pageNumber, chunk.metadata.page
 */
const extractPageNumber = (chunk) => {
    const raw =
        chunk.pageNumber ??
        chunk.page ??
        chunk.metadata?.pageNumber ??
        chunk.metadata?.page ??
        null;

    const parsed = parseInt(raw, 10);
    return isNaN(parsed) ? null : parsed;
};

/**
 * Safely extract and normalize relevance score to a 0–100 percentage.
 * Handles: decimal (0.87) → 87, already percentage (87) → 87, undefined → null
 */
const normalizeScore = (raw) => {
    if (raw == null || raw === '') return null;
    // Strip % sign if present e.g. "48.90%" → "48.90"
    const cleaned = String(raw).replace('%', '').trim();
    const num = Number(cleaned);
    if (isNaN(num)) return null;
    // If decimal (0.87) convert to percent, otherwise already a percent (48.90)
    return num <= 1 ? `${Math.round(num * 100)}%` : `${parseFloat(num.toFixed(2))}%`;
};

/**
 * Safely extract source document name.
 * Handles: chunk.source, chunk.metadata.source, chunk.fileName, chunk.metadata.fileName
 */
const extractSource = (chunk) => {
    return (
        chunk.source ??
        chunk.metadata?.source ??
        chunk.fileName ??
        chunk.metadata?.fileName ??
        'Unknown Source'
    );
};

/**
 * Safely extract the text content from a chunk.
 * Handles: chunk.text, chunk.pageContent, chunk.content
 */
const extractText = (chunk) => {
    return chunk.text ?? chunk.pageContent ?? chunk.content ?? '';
};

// ─── Main Function ────────────────────────────────────────────────────────────

const generateAnswer = async (userQuery, retrievedChunks) => {
    try {
        console.log("🧠 Assembling context and prompting the LLM...");

        // Log the first chunk so you can see its exact shape during development
        if (retrievedChunks?.length > 0) {
            console.log("📄 Sample chunk shape:", JSON.stringify(retrievedChunks[0], null, 2));
        }

        // Build context using safe extractors
        const contextText = retrievedChunks
            .map((chunk, index) => {
                const page = extractPageNumber(chunk);
                const pageLabel = page !== null ? `Page ${page}` : 'Page unknown';
                return `[Source ${index + 1} - ${pageLabel}]: ${extractText(chunk)}`;
            })
            .join("\n\n");

        // Edge case: no chunks found
        if (!contextText.trim()) {
            const mockStream = [{
                content: "I could not find any relevant information in the uploaded documents to answer your question."
            }];
            return { stream: mockStream, sourcesUsed: 0, citations: [] };
        }

        // Build and stream the RAG chain
        const chain = ragPromptTemplate.pipe(llm);
        const stream = await chain.stream({ context: contextText, question: userQuery });
        console.log("✅ LLM stream initiated.");

        // Build citations with safe field extraction
        const formattedCitations = retrievedChunks.map((chunk, index) => ({
            id: index + 1,
            sourceDocument: extractSource(chunk),
            pageNumber: extractPageNumber(chunk),       // null if not found
            exactSnippet: extractText(chunk),
            relevanceScore: normalizeScore(chunk.score ?? chunk.relevanceScore ?? chunk._score ?? chunk.metadata?.score),
        }));

        // Deduplicate by source + page
        const citationsMap = new Map();
        formattedCitations.forEach(citation => {
            const pageKey = citation.pageNumber !== null ? citation.pageNumber : 'unknown';
            const uniqueKey = `${citation.sourceDocument}-page-${pageKey}`;

            if (!citationsMap.has(uniqueKey)) {
                citationsMap.set(uniqueKey, citation);
            } else {
                const scoreLabel = citation.relevanceScore !== null
                    ? `Score: ${citation.relevanceScore}%`
                    : 'Score: N/A';
                citationsMap.get(uniqueKey).exactSnippet +=
                    `\n\n--- [ Additional excerpt (${scoreLabel}) ] ---\n\n${citation.exactSnippet}`;
            }
        });

        const uniqueCitations = Array.from(citationsMap.values());

        return {
            stream,
            sourcesUsed: retrievedChunks.length,
            citations: uniqueCitations,
        };

    } catch (error) {
        console.error("❌ LLM Generation Error:", error.message);
        throw new Error("Failed to generate an answer from the AI provider. Please check your API keys or try again later.");
    }
};

module.exports = { generateAnswer };