// tests/unit/embeddings.test.js

const { processAndStoreText } = require('../../Services/vector.services');
const { pineconeIndex } = require('../../Config/pinecone.config');

// ==========================================
// 1. MOCKS
// ==========================================

jest.mock('../../Config/pinecone.config', () => ({
    pineconeIndex: { upsert: jest.fn().mockResolvedValue(true) }
}));

jest.mock('@langchain/textsplitters', () => ({
    RecursiveCharacterTextSplitter: jest.fn().mockImplementation(() => ({
        createDocuments: jest.fn().mockResolvedValue([
            { pageContent: "This is the text we want to embed.", metadata: { source: "test.pdf" } }
        ])
    }))
}));

jest.mock('@langchain/community/embeddings/hf', () => ({
    HuggingFaceInferenceEmbeddings: jest.fn().mockImplementation(() => ({
        embedQuery: jest.fn().mockResolvedValue(new Array(384).fill(0.99)) 
    }))
}));


// ==========================================
// 2. THE EMBEDDING TEST
// ==========================================

describe('Vector Service - Embedding Generation Logic', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should generate a vector from Hugging Face and map it to the database record', async () => {
        // 1. SETUP
        const rawText = "-- 1 of 1 -- \n This is the text we want to embed.";

        // 2. ACTION: Run the function
        await processAndStoreText(rawText, "test.pdf");

        // 3. ASSERTIONS
        const upsertCall = pineconeIndex.upsert.mock.calls[0][0];
        const finalRecord = upsertCall.records[0];

        // This PROVES embedQuery was called, because this is the exact fake data we told it to return!
        expect(finalRecord.values).toEqual(new Array(384).fill(0.99));
        
        // Verify it is exactly 384 dimensions
        expect(finalRecord.values).toHaveLength(384);
    });
});