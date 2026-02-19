const { Pinecone } = require('@pinecone-database/pinecone');
require('dotenv').config();

// Initialize Pinecone
const pc = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY
});

// Target your index
const indexName = process.env.PINECONE_INDEX_NAME
const index = pc.index(indexName); 

async function runCRUDTest() {
    try {
        //console.log(" 1. UPSERTING (CREATE)");
        
        
        const dummyVector = Array(512).fill(0.1); 
        
        const recordsToUpsert = [
            {
                id: 'test-chunk-1',
                values: dummyVector,
                metadata: { text: "This is a test document chunk.", source: "test.pdf" }
            }
        ];
/* 
         await index.upsert({
            records: recordsToUpsert
        });
        console.log(" Upsert successful!");  */

         console.log(" 2. FETCHING (READ)");
        const targetId = '1758453662268.pdf-208';
        const fetchResult = await index.fetch({
            ids: [targetId]
        });
        console.log(" Fetch successful!");
        console.log("Fetched Data ID:", fetchResult.records[targetId].metadata);

        /* console.log(" 3. UPDATING (UPDATE)");
        await index.update({
            id: 'test-chunk-1',
            metadata: { text: "This is an UPDATED test document chunk.", source: "test.pdf" }
        });
        console.log(" Update successful!");

        console.log(" 4. DELETING (DELETE)");
        await index.deleteOne({
            id: 'test-chunk-1'
        });
        console.log(" Delete successful!");  */

    } catch (error) {
        console.error(" Error during CRUD operations:");
        console.error(error);
    }
}

runCRUDTest();