
const { processAndStoreText } = require('../../Services/vector.services');
const { pineconeIndex } = require('../../Config/pinecone.config');

// ==========================================
// 1. MOCK THE EXTERNAL SERVICES
// ==========================================

// Mock Pinecone so we don't actually write to the database
jest.mock('../../Config/pinecone.config', () => ({
    pineconeIndex: {
        upsert: jest.fn().mockResolvedValue(true)
    }
}));

// Mock Hugging Face so we don't trigger real network requests
jest.mock('@langchain/community/embeddings/hf', () => ({
    HuggingFaceInferenceEmbeddings: jest.fn().mockImplementation(() => ({
        // Return a dummy 384-dimension vector natively
        embedQuery: jest.fn().mockResolvedValue(new Array(384).fill(0.5))
    }))
}));

// Mock the LangChain Text Splitter to return exact chunks we can track
jest.mock('@langchain/textsplitters', () => ({
    RecursiveCharacterTextSplitter: jest.fn().mockImplementation(() => ({
        createDocuments: jest.fn().mockResolvedValue([
            { pageContent: "Chunk A is on the first page.", metadata: { source: "mock.pdf" } },
            { pageContent: "Chunk B is on the second page.", metadata: { source: "mock.pdf" } },
            { pageContent: "Chunk C is also on the second page.", metadata: { source: "mock.pdf" } }
        ])
    }))
}));

// ==========================================
// 2. THE TEST SUITE
// ==========================================

describe('Vector Service - Chunking & Page Mapping Logic', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should correctly map chunks to pages and store 384-dim vectors', async () => {
        // 1. SETUP: Structure text so markers act as FOOTERS (bottom of the page)
        const rawText = `
            Title Page Data
            Chunk A is on the first page.
            -- 1 of 10 --
            Some extra padding text.
            Chunk B is on the second page.
            Chunk C is also on the second page.
            -- 2 of 10 --
        `;
        const fileName = "mock.pdf";

        // 2. ACTION: Run your service
        await processAndStoreText(rawText, fileName);

        // 3. ASSERTION: Check the data that was about to be sent to Pinecone
        
        // Grab the arguments passed to pineconeIndex.upsert
        const upsertCall = pineconeIndex.upsert.mock.calls[0][0];
        const records = upsertCall.records;

        // Verify we generated 3 records
        expect(records).toHaveLength(3);

        // Verify Chunk A was assigned to Page 1 (It appears BEFORE the "-- 1 of 10 --" footer)
        expect(records[0].metadata.text).toBe("Chunk A is on the first page.");
        expect(records[0].metadata.pageNumber).toBe(1);

        // Verify Chunk B was assigned to Page 2 (It appears AFTER Page 1 footer, BEFORE Page 2 footer)
        expect(records[1].metadata.text).toBe("Chunk B is on the second page.");
        expect(records[1].metadata.pageNumber).toBe(2);

        // Verify Chunk C was assigned to Page 2 
        expect(records[2].metadata.text).toBe("Chunk C is also on the second page.");
        expect(records[2].metadata.pageNumber).toBe(2);

        // Verify the vectors were kept strictly at 384 dimensions (no padding!)
        expect(records[0].values).toHaveLength(384);

        // Ensure the ID formatting works (replacing spaces with underscores)
        expect(records[0].id).toBe('mock.pdf-0');
    });
});