SD-2: 
Initialize Git repository with proper .gitignore
Setup Node.js/Express backend structure
Setup React frontend boilerplate
Configure environment variables (.env files)
Setup MongoDB connection


SD-3: 
Install and configure Multer for file uploads
Create POST endpoint for PDF upload (/api/upload)
Integrate pdf-parse library for text extraction
Implement file validation (PDF only, size limits)
Error handling for corrupted files
Return extracted text in JSON response


SD-4: 
Setup Pinecone account or MongoDB Atlas Vector Search
Configure connection credentials in environment
Define vector index schema (dimensions, metadata fields)
Create database connection utilities
Implement index creation/initialization logic
Test connection and basic CRUD operations



SD-5
Install LangChain or text-splitting libraries
Implement recursive text chunking (with overlap)
Configure chunk size and overlap parameters
Integrate OpenAI embeddings API or HuggingFace
Convert text chunks to vector embeddings
Store embeddings with metadata (page numbers, source document)


SD-6
Create test suite using Jest or Mocha
Write unit tests for PDF parsing
Write unit tests for text chunking
Write unit tests for embedding generation
Write unit tests for vector storage
Validate no data loss during pipeline
Document test coverage report



SD-7
Implement query embedding function
Create similarity search function (cosine similarity)
Configure top-k retrieval (e.g., top 5 chunks)
Add relevance scoring threshold
Implement metadata filtering capabilities
Return ranked results with scores
Optimize search performance 


SD-8
Install LangChain or LlamaIndex framework
Configure LLM API credentials (OpenAI/Anthropic)
Create RAG chain/pipeline
Implement prompt template for context injection
Build query-context-response flow
Add error handling for API failures
Test with sample queries


SD-9
Track source metadata through retrieval pipeline
Format citation response structure
Include page numbers in responses
Include exact text snippets used
Add citation links/references in response
Implement citation deduplication
Test citation accuracy



SD-10
Create confidence scoring mechanism
Implement relevance threshold checks
Add prompt engineering for truthfulness
Build fallback response system
Test with out-of-scope queries
Add confidence scores to responses
Log uncertain queries for review


SD-11
Implement Server-Sent Events (SSE) endpoint
Configure streaming from LLM API
Build token-by-token response streaming
Add proper SSE headers and formatting
Implement client-side event handling
Test streaming latency and performance
Add error handling for stream interruptions


SD-12,SD-13(MVP)

SD-12 
Implement drag-and-drop file upload component
Build file preview/validation UI
Create upload progress indicators
Display indexing status (queued, processing, complete)
Add file management (delete, reupload)
Show error states and validation messages
Implement responsive design

SD-13
Create chat UI component (message bubbles)
Integrate Markdown rendering library (react-markdown)
Implement auto-scroll to latest message
Add typing indicators during streaming
Build message history display
Add copy-to-clipboard functionality
Style chat interface professionally


SD-14
Implement PII detection middleware
Create regex patterns for SSN detection
Build name entity recognition (NER) for patient names
Implement masking/redaction logic
Add whitelist for acceptable terms
Create audit log for PII detections
Test with sample medical documents
Document PII handling policy


SD-15 
Profile and optimize vector search queries
Implement caching for frequent queries
Fix UI rendering issues and glitches
Add loading states for all async operations
Conduct stress testing with large PDFs
Measure and document performance metrics
Fix memory leaks if any
Optimize frontend bundle size