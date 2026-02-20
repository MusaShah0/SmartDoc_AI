
const { processAndStoreText } = require('../../Services/vector.services');
const { pineconeIndex } = require('../../Config/pinecone.config');

// ==========================================
// 1. MOCKS
// ==========================================

// Mock Pinecone to simply return a success response
jest.mock('../../Config/pinecone.config', () => ({
    pineconeIndex: { upsert: jest.fn().mockResolvedValue(true) }
}));

// Mock Text Splitter to output a predictable chunk
jest.mock('@langchain/textsplitters', () => ({
    RecursiveCharacterTextSplitter: jest.fn().mockImplementation(() => ({
        createDocuments: jest.fn().mockResolvedValue([
            { pageContent: "This is the storage test chunk.", metadata: { source: "test.pdf" } }
        ])
    }))
}));

// Mock Hugging Face to return a static fake vector
jest.mock('@langchain/community/embeddings/hf', () => ({
    HuggingFaceInferenceEmbeddings: jest.fn().mockImplementation(() => ({
        embedQuery: jest.fn().mockResolvedValue(new Array(384).fill(0.55)) 
    }))
}));

// ==========================================
// 2. THE STORAGE TEST
// ==========================================

describe('Vector Service - Vector Storage Logic', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should properly format the payload and upload records to Pinecone', async () => {
        // 1. SETUP
        const rawText = "-- 1 of 1 -- \n This is the storage test chunk.";
        const fileName = "test.pdf"; 

        // 2. ACTION
        const result = await processAndStoreText(rawText, fileName);

        // 3. ASSERTIONS
        
        // A. Did we actually call the database?
        expect(pineconeIndex.upsert).toHaveBeenCalledTimes(1);

        // B. Did we send the exact right payload shape?
        const upsertCallArg = pineconeIndex.upsert.mock.calls[0][0];
        
        // Ensure we sent a "records" array
        expect(upsertCallArg).toHaveProperty('records');
        const uploadedRecord = upsertCallArg.records[0];

        // Check the ID (Ensure it exists - adjust the exact string if you use a specific ID naming rule like UUIDs)
        expect(typeof uploadedRecord.id).toBe('string');

        // Check the Vector Values
        expect(uploadedRecord.values).toEqual(new Array(384).fill(0.55));

        // Check the Metadata (This is crucial, as this is how the AI knows what text to return to the user later!)
        expect(uploadedRecord.metadata).toEqual(
            expect.objectContaining({
                text: "This is the storage test chunk."
            })
        );
    });

    it('should throw an error if the database connection fails', async () => {
        // Force Pinecone to simulate an outage/crash
        pineconeIndex.upsert.mockRejectedValueOnce(new Error("Pinecone connection failed"));
        
        const rawText = "-- 1 of 1 -- \n This is the storage test chunk.";
        
        // Verify our service handles the crash gracefully or throws the expected error
        await expect(processAndStoreText(rawText, "test.pdf")).rejects.toThrow("Pinecone connection failed");
    });
});