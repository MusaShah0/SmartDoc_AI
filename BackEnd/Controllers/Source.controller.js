const fs = require('fs');
const pdfModule = require('pdf-parse'); 
const { processAndStoreText } = require('../Services/vector.services');

const SourceUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const dataBuffer = fs.readFileSync(req.file.path);
    const uint8ArrayData = new Uint8Array(dataBuffer);

    const render_page = (pageData) => {
      return pageData.getTextContent()
        .then((textContent) => {
          let lastY, text = '';
          for (let item of textContent.items) {
            if (lastY == item.transform[5] || !lastY) {
              text += item.str;
            } else {
              text += '\n' + item.str;
            }
            lastY = item.transform[5];
          }
          return `\n[[PAGE_${pageData.pageIndex + 1}]]\n` + text;
        });
    };

    let textContent = "";
    
    if (pdfModule.PDFParse) {
        const parser = new pdfModule.PDFParse(uint8ArrayData);
        
        const data = await parser.getText({ pagerender: render_page });
        textContent = typeof data === 'string' ? data : data.text;
    } else {
        // Fallback for standard version
        const parsePDF = typeof pdfModule === 'function' ? pdfModule : pdfModule.default;
        const data = await parsePDF(dataBuffer, { pagerender: render_page });
        textContent = data.text;
    }

    
     const result = await processAndStoreText(textContent, req.file.originalname);

    return res.status(200).json({
      message: 'PDF parsed successfully with class-based parser!',
      metadata: {
        docName: req.file.originalname,
        totalTextLength: textContent.length
      },
      preview: result
    });

  } catch (error) {
    console.error("PDF Parsing Error:", error);
    return res.status(500).json({ 
      error: 'Failed to parse the PDF.',
      details: error.message
    });
  }
};

module.exports = { SourceUpload };