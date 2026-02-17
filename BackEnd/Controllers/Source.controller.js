const fs = require('fs');
const { PDFParse } = require('pdf-parse'); 

const SourceUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded or file rejected by filter.' });
    }

    const dataBuffer = fs.readFileSync(req.file.path);
    

    const uint8ArrayData = new Uint8Array(dataBuffer);

    const parser = new PDFParse(uint8ArrayData);
    
    const data = await parser.getText();
    
    
    const textContent = typeof data === 'string' ? data : data.text;
    

    

    return res.status(200).json({
      message: 'Document uploaded and parsed successfully!',
      metadata: {
        docName: req.file.originalname,
        fileName: req.file.filename,
        size: req.file.size
      },
      extractedText: textContent
    });

  } catch (error) {
    console.error("PDF Parsing Error:", error);
    
    return res.status(500).json({ 
      error: 'Failed to parse the PDF. The file may be corrupted or encrypted.',
      details: error.message
    });
  }
};

module.exports = { SourceUpload };