const { HuggingFaceInferenceEmbeddings } = require("@langchain/community/embeddings/hf");
const { pineconeIndex } = require('../Config/pinecone.config');

// We must use the exact same model we used for ingestion!
const embeddings = new HuggingFaceInferenceEmbeddings({
    apiKey: process.env.HUGGINGFACEHUB_API_TOKEN,
    model: "sentence-transformers/all-MiniLM-L6-v2",
});


const retrieveRelevantChunks = async (options) => {
    try {
        console.log(`\n🔍 Processing Query: "${options.userQuery}"`);

        // --- CONFIGURATION DEFAULTS ---
        /* const topK = options.topK || 5;                  // Default to top 5 chunks
        const scoreThreshold = options.scoreThreshold || 0.50; // Ignore chunks under 50% relevance
        const fileFilter = options.fileName ? { source: { "$eq": options.fileName } } : undefined; */

        // 1. EMBED THE QUERY
        console.log("🌀 Generating query embedding...");
        const queryVector = await embeddings.embedQuery(options.userQuery);

        // 2. PREPARE THE SEARCH PARAMETERS
        const searchParams = {
            vector: queryVector,
            topK: options.topK,
            includeMetadata: true,
            filter : options.fileFilter, 
            includeValues: false   // Optimization: Don't download the 384-dim arrays back to Node
        };

        // 3. APPLY METADATA FILTERS (If a specific file is targeted)
       /*  if (fileFilter) {
            searchParams.filter = fileFilter;
            console.log(`📂 Filtering search to document: ${options.fileName}`);
        } */

        // 4. EXECUTE SIMILARITY SEARCH
        console.log(`📡 Searching Pinecone database...`);
        const searchResults = await pineconeIndex.query(searchParams);

        // 5. APPLY RELEVANCE THRESHOLD
        // Pinecone automatically sorts by score (highest first). We just trim the low-scoring ones.
        const filteredResults = searchResults.matches.filter(match => match.score >= options.scoreThreshold/100);

        // 6. FORMAT AND RANK RESULTS
        const formattedResults = filteredResults.map((match, index) => ({
            rank: index + 1,
            score: (match.score * 100).toFixed(2) + '%', // Convert 0.754 to "75.40%"
            text: match.metadata.text,
            pageNumber: match.metadata.pageNumber,
            source: match.metadata.source
        }));

        console.log(`✅ Found ${formattedResults.length} relevant chunks (Threshold: >${options.scoreThreshold}%).`);

        return {
            success: true,
            query: options.userQuery,
            totalRetrieved: formattedResults.length,
            results: formattedResults
        };

    } catch (error) {
        console.error("❌ Vector Retrieval Error:", error);
        throw error;
    }
};

module.exports = { retrieveRelevantChunks };