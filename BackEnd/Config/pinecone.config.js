require('dotenv').config();
const { Pinecone } = require('@pinecone-database/pinecone');

const pc = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY
});


const indexName = process.env.PINECONE_INDEX_NAME
const pineconeIndex = pc.index(indexName);

// 3. Define the connection check function
async function checkPineconeConnection() {
    try {
        // describeIndexStats() returns the vector count, dimensions, and metric
        const stats = await pineconeIndex.describeIndexStats();
        console.log(` Successfully connected to Pinecone index: '${indexName}'`);
        console.log(" Index Stats:", stats);
        return stats;
    } catch (error) {
        console.error(` Pinecone Connection Error: ${error.message}`);
        throw error;
    }
}

// 4. Test the connection when this file is run directly 

if (require.main === module) {
    checkPineconeConnection();
}


module.exports = {
    pineconeIndex,
    checkPineconeConnection
};