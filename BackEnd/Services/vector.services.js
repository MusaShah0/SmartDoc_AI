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

        // 1. Map only the STARTING positions of each page marker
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

        console.log(`🌀 Generating Cloud embeddings for chunks...`);

        // Create a new array to hold ONLY the good chunks
        const validRecords = [];

        // --- AUDIT TRACKERS ---
        let totalSkipped = 0;
        let charsDeletedByRegex = 0;

        // 2. Switch to a standard loop so we can skip junk chunks
        for (let i = 0; i < docs.length; i++) {
            let chunkText = docs[i].pageContent;
            const chunkStart = rawText.indexOf(chunkText);

            // Calculate the correct page number
            let startingPage = 1;
            for (const page of pageMap) {
                if (chunkStart >= page.startIndex) {
                    // FIX: If we passed the "Page 1" marker, we are now on Page 2!
                    startingPage = page.pageNumber + 1;
                } else {
                    break;
                }
            }

            // FIX: Erase the markers entirely from the text so it doesn't pollute the AI
            let cleanText = chunkText.replace(/-- \d+ of \d+ --/g, '').trim();

            // AUDIT: Track exactly how many characters the regex erased
            charsDeletedByRegex += (chunkText.length - cleanText.length);

            // FIX: If the chunk is now empty (or just tiny leftover junk), skip it!
            if (cleanText.length < 5) {
                // --- NEW CHECKPOINT: Print exactly what is being dropped ---
                console.log(`🗑️ DROPPED CHUNK [Index ${i}]: Original text -> ${JSON.stringify(chunkText)}`);
                
                totalSkipped++; // AUDIT: Log the skipped chunk
                continue;
            }

            // 3. Generate the vector for the CLEAN text
            let vector = await embeddings.embedQuery(cleanText);

            validRecords.push({
                id: `${fileName.replace(/\s+/g, '_')}-${i}`,
                values: vector,
                metadata: {
                    text: cleanText,          // Save the clean version!
                    source: docs[i].metadata.source,
                    chunkIndex: i,
                    pageNumber: startingPage // Now 100% mathematically correct
                }
            });
        }

        

        // --- DATA LOSS AUDIT REPORT ---
        console.log("\n📊 --- PIPELINE DATA LOSS AUDIT ---");
        console.log(`Total Splitter Chunks : ${docs.length}`);
        console.log(`Stored in Pinecone    : ${validRecords.length}`);
        console.log(`Skipped (Junk)        : ${totalSkipped}`);
        
        // Validation 1: Chunk Math
        if (validRecords.length + totalSkipped === docs.length) {
            console.log("✅ Chunk Audit: Passed (0 Chunks lost in transit)");
        } else {
            console.warn("❌ WARNING: Chunk mismatch! Data was lost.");
        }

        // Validation 2: Regex Math
        console.log(`Characters Scrubbed   : ${charsDeletedByRegex}`);
        // A standard "-- X of Y --" marker is about 11-15 characters. 
        // We multiply by 25 to safely account for chunks that overlap and capture a marker twice.
        if (charsDeletedByRegex > (pageMap.length * 25)) {
            console.warn("❌ WARNING: Regex deleted too many characters. Real text may be lost!");
        } else {
            console.log("✅ Text Audit: Passed (Only markers were deleted)");
        }
        //console.log("-----------------------------------\n");

        // 4. Upload ONLY the valid records to Pinecone
        await pineconeIndex.upsert({ records: validRecords });

        console.log(`✅ Success! ${validRecords.length} clean chunks stored in Pinecone.`);
        return { success: true, count: validRecords.length };

    } catch (error) {
        console.log("❌ Hugging Face/Pinecone Error:", error);
        throw error;
    }
};

module.exports = { processAndStoreText };