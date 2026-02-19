const { RecursiveCharacterTextSplitter } = require("@langchain/textsplitters");
const { HuggingFaceInferenceEmbeddings } = require("@langchain/community/embeddings/hf");
const { pineconeIndex } = require('../Config/pinecone.config');

const embeddings = new HuggingFaceInferenceEmbeddings({
    apiKey: process.env.HUGGINGFACEHUB_API_TOKEN,
    model: "sentence-transformers/all-MiniLM-L6-v2", 
});

const processAndStoreText = async (rawText, fileName) => {
    try {
        console.log("✂️ Mapping pages and Starting Recursive Chunking...");

        // 1. Map only the STARTING positions of each page
        // Using the markers naturally found in your document: e.g., "-- 1 of 64 --"
        const pageMarkers = [...rawText.matchAll(/-- (\d+) of \d+ --/g)];
        const pageMap = pageMarkers.map(match => ({
            pageNumber: parseInt(match[1]),
            startIndex: match.index
        }));

        const splitter = new RecursiveCharacterTextSplitter({
            chunkSize: 1000,
            chunkOverlap: 200,
        });

        const docs = await splitter.createDocuments([rawText], [{ source: fileName }]);

        console.log(`🌀 Generating Cloud embeddings for ${docs.length} chunks...`);

        const records = await Promise.all(docs.map(async (doc, i) => {
            const chunkText = doc.pageContent;
            
           
            const chunkStart = rawText.indexOf(chunkText);

            
            let startingPage = 1; 
            for (const page of pageMap) {
                
                if (chunkStart >= page.startIndex) {
                    startingPage = page.pageNumber;
                } else {
                    // Since pageMap is in order, the moment we see a page that starts AFTER our chunk,
                    // we know we've found our answer. Break the loop to save time.
                    break; 
                }
            }

            
            let vector = await embeddings.embedQuery(chunkText);

            // 🎯 DIMENSION FIX: Pad the 384-dim vector to 512-dims so Pinecone accepts it
            if (vector.length < 512) {
                vector = [...vector, ...new Array(512 - vector.length).fill(0)];
            }

            return {
                id: `${fileName.replace(/\s+/g, '_')}-${i}`,
                values: vector,
                metadata: {
                    text: chunkText,
                    source: doc.metadata.source,
                    chunkIndex: i,
                    pageNumber: startingPage 
                }
            };
        }));

        
        await pineconeIndex.upsert({ records });

        console.log("✅ Success! PDF context stored in Pinecone.");
        return { success: true, count: docs.length };

    } catch (error) {
        console.error("❌ Hugging Face/Pinecone Error:", error);
        throw error;
    }
};

module.exports = { processAndStoreText };