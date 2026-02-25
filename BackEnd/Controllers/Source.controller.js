const fs = require('fs');
const pdfModule = require('pdf-parse'); 
const { processAndStoreText } = require('../Services/vector.services');
const {retrieveRelevantChunks}=require('../Services/retrival.services')
const {generateAnswer}=require('../Services/generation.services')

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

const Chat = async (req, res) => {
    // 1. SET SSE HEADERS
    // This tells the browser: "Keep this connection open, I'm going to stream data to you!"
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
    });

    try {
        console.log(`💬 New chat request received: "${req.body.userQuery}"`);

        const source = await retrieveRelevantChunks(req.body);

        
        const { stream, sourcesUsed, citations } = await generateAnswer(req.body.userQuery, source.results);

        // 4. SEND METADATA IMMEDIATELY
        // Send the citations to the frontend first so the UI updates instantly
        res.write(`data: ${JSON.stringify({ type: "metadata", sourcesUsed, citations })}\n\n`);

        // 5. STREAM THE TOKENS
        let fullResponse = ""; // We build this up to check for hallucinations at the end

        for await (const chunk of stream) {
            if (chunk.content) {
                fullResponse += chunk.content;
                // Send each word to the frontend as it's generated
                res.write(`data: ${JSON.stringify({ type: "token", text: chunk.content })}\n\n`);
            }
        }

        // 6. HALLUCINATION CHECK (Post-Stream)
        // Now that the stream is finished, we check the full text we silently built
        if (fullResponse.includes("I don't know based on the provided documents")) {
            console.warn(`⚠️ [LOGGED FOR REVIEW] AI could not answer query: "${req.body.userQuery}"`);
            // Optional: Save this query to your database so you know what users are failing to find!
        }

        // 7. CLOSE THE STREAM GRACEFULLY
        res.write(`data: [DONE]\n\n`);
        res.end();

    } catch (error) {
        console.error("❌ Chat Controller Error:", error.message);
        // If it breaks, let the frontend know before closing the connection
        res.write(`data: ${JSON.stringify({ type: "error", message: "An error occurred while generating the response." })}\n\n`);
        res.end();
    }

    // 8. HANDLE CLIENT DISCONNECTS
    // If the user closes the tab or hits refresh while the AI is typing, this stops the process
    req.on('close', () => {
        console.log("⚠️ Client closed the connection early.");
        res.end();
    });
};

module.exports = { SourceUpload,Chat };