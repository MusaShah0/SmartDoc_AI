
const fs = require('fs');
const { SourceUpload } = require('../../Controllers/Source.controller'); 


jest.mock('fs');

// Switch off the Vector DB upload so Pinecone is never touched
jest.mock('../../Services/vector.services', () => ({
    processAndStoreText: jest.fn().mockResolvedValue("Fake Success") 
}));

// Switch off the real PDF parser and force it to return fake text
jest.mock('pdf-parse', () => ({
    PDFParse: jest.fn().mockImplementation(() => ({
        getText: jest.fn().mockResolvedValue({ text: "Hello, this is fake PDF text!" })
    }))
}));


// ==========================================
// 2. THE ACTUAL TEST
// ==========================================

describe('PDF Parsing Controller', () => {

    // Helper: Creates fake Express req and res objects
    const mockRes = () => {
        const res = {};
        res.status = jest.fn().mockReturnValue(res);
        res.json = jest.fn().mockReturnValue(res);
        return res;
    };

    it('should read the file, parse the PDF, and return 200', async () => {
        // 1. SETUP: Give the controller a fake file path
        const req = { 
            file: { path: '/fake/path/file.pdf', originalname: 'test.pdf' } 
        };
        const res = mockRes();

        // Tell our fake File System to return a fake buffer
        fs.readFileSync.mockReturnValue(Buffer.from('fake binary data'));

        // 2. ACTION: Run the controller
        await SourceUpload(req, res);

        // 3. CHECK RESULTS: Did the parsing logic work correctly?
        
        // Did it try to read our fake file?
        expect(fs.readFileSync).toHaveBeenCalledWith('/fake/path/file.pdf'); 
        
        // Did it return a 200 Success status?
        expect(res.status).toHaveBeenCalledWith(200); 

        // Did it send back the fake text we told the parser to generate?
        expect(res.json).toHaveBeenCalledWith({
            message: 'PDF parsed successfully with class-based parser!',
            metadata: {
                docName: 'test.pdf',
                totalTextLength: 29 // The length of "Hello, this is fake PDF text!"
            },
            preview: "Fake Success" // This proves our Pinecone mock worked!
        });
    });
});