const fs = require('fs');
const pdfModule = require('pdf-parse'); 
const { processAndStoreText } = require('../Services/vector.services');
const {retrieveRelevantChunks}=require('../Services/retrival.services')
const {generateAnswer}=require('../Services/generation.services')
const Client=require('../Config/Redis.config')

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
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
    });
    res.flushHeaders();

    req.on('close', () => {
        console.log("⚠️ Client closed the connection early.");
        res.end();
    });

    try {
        console.log(`💬 New chat request received: "${req.query.userQuery}"`);

        // ── Cache key must use the variable, not a string literal ──
        const cacheKey = `rag:${req.query.fileName}:${req.query.userQuery}`;
        let results = null;

        // ── Check Redis cache first ──
        const cached = await Client.get(cacheKey);
        if (cached) {
            console.log("⚡ Cache hit — skipping Pinecone retrieval.");
            results = JSON.parse(cached);
        } else {
            // ── Cache miss — retrieve from Pinecone ──
            const source = await retrieveRelevantChunks(req.query);

            if (!source.results || source.results.length === 0) {
                res.write(`data: ${JSON.stringify({ type: "token", text: "I wasn't able to find any relevant information that matches your question closely enough.\n\n" })}\n\n`);
                res.write(`data: ${JSON.stringify({ type: "token", text: "The **score threshold** may be set too high — try lowering it for broader matches." })}\n\n`);
                res.write(`data: ${JSON.stringify({ type: "metadata", sourcesUsed: 0, citations: [] })}\n\n`);
                res.write(`data: [DONE]\n\n`);
                res.end();
                return;
            }

            results = source.results;

            // ── Store in Redis with 1 hour TTL ──
            await Client.set(cacheKey, JSON.stringify(results), 'EX', 3600);
            console.log("💾 Results cached in Redis.");
        }

        // ── Generate answer from results (cached or fresh) ──
        const { stream, sourcesUsed, citations } = await generateAnswer(req.query.userQuery, results);

        let fullResponse = "";

        for await (const chunk of stream) {
            if (chunk.content) {
                fullResponse += chunk.content;
                res.write(`data: ${JSON.stringify({ type: "token", text: chunk.content })}\n\n`);
            }
        }

        const didNotKnow = fullResponse.includes("I don't know based on the provided documents");

        if (didNotKnow) {
            console.warn(`⚠️ [LOGGED FOR REVIEW] AI could not answer query: "${req.query.userQuery}"`);
        }

        res.write(`data: ${JSON.stringify({
            type: "metadata",
            sourcesUsed: didNotKnow ? 0 : sourcesUsed,
            citations: didNotKnow ? [] : citations,
        })}\n\n`);

        res.write(`data: [DONE]\n\n`);
        res.end();

    } catch (error) {
        console.error("❌ Chat Controller Error:", error.message);
        res.write(`data: ${JSON.stringify({ type: "error", message: "An error occurred while generating the response." })}\n\n`);
        res.end();
    }
};
module.exports = { SourceUpload,Chat };