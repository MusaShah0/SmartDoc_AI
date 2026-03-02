# SmartDoc·AI — RAG Document Intelligence System

> **HIPAA-compliant, privacy-first document Q&A platform powered by LangChain, Pinecone, and Gemini 2.5 Flash.**



## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Setup & Installation](#setup--installation)
- [Environment Configuration](#environment-configuration)
- [API Documentation](#api-documentation)
- [Usage Examples](#usage-examples)
- [HIPAA PII Middleware](#hipaa-pii-middleware)
- [Performance & Caching](#performance--caching)
- [Testing](#testing)
- [Sprint Delivery Log](#sprint-delivery-log)

---

## Overview

SmartDoc·AI is a production-grade Retrieval-Augmented Generation (RAG) system that lets users upload PDF documents and ask natural language questions about their content. The system retrieves semantically relevant chunks from a Pinecone vector database, passes de-identified context to Google Gemini 2.5 Flash, and streams the response back token-by-token via Server-Sent Events.

Built for healthcare and sensitive document use cases, the system implements full **HIPAA Safe Harbor de-identification** (45 CFR §164.514(b)) — all 18 PHI identifier categories are detected and redacted before any data reaches the LLM.

**At a glance:**
- 🟢 **5/5 unit tests passing** — ingestion, parsing, chunking, embedding, vector storage
- 🟢 **573 load test iterations — 0% failure rate** at 10 concurrent users
- 🟢 **609 ms average response time**, p(95) under 1 second
- 🔒 **All 18 HIPAA PHI identifiers** detected and redacted before LLM sees any data

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React)                          │
│  UploadDashboard ──► Drag & Drop ──► Upload Progress             │
│  ChatWindow      ──► SSE Stream  ──► Markdown Rendering          │
│  ChatOptions     ──► TopK / Score Threshold Configuration        │
└──────────────────────────┬───────────────────────────────────────┘
                           │  HTTP / SSE
┌──────────────────────────▼───────────────────────────────────────┐
│                      BACKEND (Express.js)                        │
│                                                                  │
│  POST /api/upload                                                │
│    └─► Multer (validation) ──► pdf-parse ──► Text Extraction     │
│         └─► Text Splitter ──► HuggingFace Embeddings             │
│              └─► Pinecone Upsert (with metadata)                 │
│                                                                  │
│  GET /api/chat (SSE)                                             │
│    └─► Redis Cache Check                                         │
│         ├─► [HIT]  Cached chunks ──────────────────────┐         │
│         └─► [MISS] Query Embedding ──► Pinecone Search  │         │
│                     └─► PII Middleware (18 PHI types)   │         │
│                          └─► LangChain RAG Chain ◄──────┘         │
│                               └─► Gemini 2.5 Flash Stream        │
│                                    └─► SSE Token Stream          │
└──────────────────────────────────────────────────────────────────┘
          │                     │                    │
     ┌────▼────┐          ┌─────▼─────┐       ┌─────▼─────┐
     │ MongoDB │          │ Pinecone  │       │   Redis   │
     │ (Meta)  │          │ (Vectors) │       │  (Cache)  │
     └─────────┘          └───────────┘       └───────────┘
```

### Query Pipeline — Step by Step

```
User Query
    │
    ▼
[1] PII Sanitization        — scrub any PHI in the question itself
    │
    ▼
[2] Redis Cache Lookup       — key: rag:{fileName}:{userQuery}
    ├── HIT  ──► Use cached Pinecone results (bypasses embedding + search)
    └── MISS ──► HuggingFace Embed ──► Pinecone Similarity Search
                      └─► Store results in Redis (TTL: 1 hr)
    │
    ▼
[3] Chunk Sanitization       — scrub PHI from every retrieved chunk
    │
    ▼
[4] LangChain RAG Chain      — inject sanitized context + question
    │
    ▼
[5] Gemini 2.5 Flash         — stream tokens via SSE
    │
    ▼
[6] Citation Sanitization    — scrub PHI from snippets shown in UI
    │
    ▼
[7] Audit Log                — record detection types (never original values)
```

---

## Features

### Document Processing (SD-3, SD-5)
- PDF upload with drag-and-drop — 10 MB limit, PDF-only validation
- Text extraction via `pdf-parse` with page number tracking
- Recursive text chunking (`RecursiveCharacterTextSplitter`) with configurable size and overlap
- Custom `-- X of Y --` footer parsing for precise page number assignment per chunk
- HuggingFace embeddings — `sentence-transformers/all-MiniLM-L6-v2` (384 dimensions)
- Pinecone vector upsert with full metadata (source, page, chunk index)

### Retrieval & Generation (SD-7, SD-8, SD-9)
- Semantic similarity search with cosine similarity scoring
- Configurable Top-K retrieval (user-selectable in UI, 1–20)
- Score threshold filtering — only chunks above relevance cutoff returned
- LangChain RAG chain with Gemini 2.5 Flash
- Citation tracking — page numbers, source document, exact snippets, relevance scores
- Citation deduplication by source + page

### Streaming (SD-11)
- Server-Sent Events endpoint (`GET /api/chat`)
- Token-by-token streaming from Gemini via LangChain
- Metadata event sent after stream completes
- Hallucination guard — citations suppressed when LLM responds with "I don't know"
- Early disconnection handling via `req.on('close')` — prevents zombie connections

### HIPAA Compliance (SD-14)
- All 18 PHI identifier categories detected and redacted per 45 CFR §164.514(b)
- Two-pass NER for patient names — collects all name tokens first, then replaces globally
- Whitelist for acceptable placeholder terms
- Audit log — PHI-free, records detection types and counts only
- Three sanitization layers: query input → chunk context → citation output

### Performance (SD-15)
- Redis caching for Pinecone retrieval results (1 hr TTL, key: `rag:{fileName}:{userQuery}`)
- 10,000-iteration safety cap on all regex patterns — prevents catastrophic backtracking
- Per-pattern try/catch — single pattern failure never crashes the pipeline

### Frontend (SD-12, SD-13)
- Dark-themed UI — `#060a14` background, indigo accents
- Real-time upload progress with status badges (queued → uploading → processing → indexed)
- Markdown rendering via `react-markdown` + `remark-gfm`
- Auto-scroll, typing indicators, streaming cursor
- Copy-to-clipboard for AI responses
- Expandable citation cards with relevance score display

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, React Router, Axios |
| Markdown | react-markdown, remark-gfm |
| Backend | Node.js 18+, Express.js |
| File Handling | Multer, pdf-parse |
| Text Splitting | LangChain RecursiveCharacterTextSplitter |
| Embeddings | HuggingFace Inference API — sentence-transformers/all-MiniLM-L6-v2 |
| Vector DB | Pinecone (cosine similarity, 384 dimensions) |
| LLM | Google Gemini 2.5 Flash |
| RAG Framework | LangChain JS (@langchain/google-genai) |
| Caching | Redis |
| Database | MongoDB |
| Streaming | Server-Sent Events (SSE) |
| PII | Custom HIPAA middleware (regex + NER, 18 identifier categories) |
| Testing | Jest — external services mocked |
| Load Testing | Grafana k6 |

---

## Project Structure

```
smartdoc-ai/
├── BackEnd/
│   ├── Config/
│   │   ├── pinecone.config.js        # Pinecone client + index initialization
│   │   └── Redis.config.js           # Redis client + connection setup
│   │
│   ├── Controllers/
│   │   └── Source.controller.js      # Upload, chunking, embedding, Pinecone upsert
│   │
│   ├── Middlewares/
│   │   └── upload.middleware.js      # Multer config, file validation (PDF, 10 MB)
│   │
│   ├── Routes/
│   │   └── Source.route.js           # Express route definitions
│   │
│   ├── Scripts/                      # Utility / migration scripts
│   │
│   ├── Services/
│   │   ├── generation.services.js    # LangChain RAG chain + HIPAA PII middleware
│   │   ├── pii_audit.log             # HIPAA audit trail (auto-generated, never commit)
│   │   ├── retrival.services.js      # Pinecone similarity search
│   │   └── vector.services.js        # HuggingFace embedding + Pinecone upsert
│   │
│   ├── tests/unit/
│   │   ├── embedding.test.js         # HuggingFace API integration
│   │   ├── pdfparsing.test.js        # Express controller + PDF extraction
│   │   ├── storage.test.js           # Pinecone upsert + fault tolerance
│   │   ├── TEST_REPORT.md            # Jest test results report
│   │   └── textchunking.test.js      # LangChain splitter + page mapping
│   │
│   ├── .env                          # Environment variables (never commit)
│   └── index.js                      # Express app entry point
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── UploadDashboard.jsx   # Drag-and-drop upload UI
│   │   │   ├── ChatWindow.jsx        # Chat UI with SSE streaming
│   │   │   └── ChatOptions.jsx       # TopK / threshold configuration
│   │   ├── App.jsx
│   │   └── index.css
│   └── package.json
│
└── README.md
```

---

## Setup & Installation

### Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 18+ |
| npm | 9+ |
| Redis | 7+ (local or cloud) |
| MongoDB | 6+ (local or Atlas) |
| Pinecone account | Free tier sufficient |
| HuggingFace account | Free API token |
| Google AI Studio | Gemini API key |

### 1. Clone the Repository

```bash
git clone https://github.com/your-org/SmartDoc_ai.git
cd SmartDoc_ai
```

### 2. Backend Setup

```bash
cd backend
npm install
```

> **Peer dependency note:** If you see an `ERESOLVE` conflict involving `dotenv` and `@langchain/community`:
> ```bash
> npm install dotenv@16
> ```
> This aligns dotenv with the version required by `@browserbasehq/stagehand`. No functionality is affected.

### 3. Frontend Setup

```bash
cd frontend
npm install
```

### 4. Start Redis

```bash
# macOS
brew services start redis

# Ubuntu / Debian
sudo systemctl start redis

# Docker
docker run -d -p 6379:6379 redis:7
```



### 5. Run the Application

```bash
# Terminal 1 — Backend
cd backend && npm run dev

# Terminal 2 — Frontend
cd frontend && npm run dev
```

| Service | URL |
|---|---|
| Backend API | http://localhost:9000 |
| Frontend | http://localhost:5173 |

---

## Environment Configuration

### Backend — `.env`

```env
# ── Server ──────────────────────────────────────────
PORT=9000
NODE_ENV=development

# ── MongoDB ─────────────────────────────────────────
MONGODB_URI=mongodb://localhost:27017/smartdoc

# ── Pinecone ────────────────────────────────────────
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX_NAME=your_index_name
PINECONE_ENVIRONMENT=us-east-1-aws

# ── HuggingFace ─────────────────────────────────────
HUGGINGFACE_API_KEY=hf_your_token_here

# ── Google Gemini ────────────────────────────────────
GOOGLE_API_KEY=your_gemini_api_key






```

### Pinecone Index Configuration

```
Dimensions:  384      (sentence-transformers/all-MiniLM-L6-v2)
Metric:      cosine
Pod Type:    starter  (free tier)

Metadata fields:
  source       string  — PDF filename
  pageNumber   number  — page in source document
  chunkIndex   number  — position in document
  text         string  — raw chunk content
```

---

## API Documentation

### `POST /api/upload`

Upload and index a PDF document.

**Request**
```
Content-Type: multipart/form-data
Body:         file  (PDF, max 10 MB)
```

**Success Response — 200**
```json
{
  "message": "File uploaded and indexed successfully.",
  "fileName": "patient_record.pdf",
  "chunksIndexed": 24,
  "pages": 3
}
```

**Error Responses**
```json
{ "error": "Invalid file type. Only PDF is supported." }
{ "error": "File exceeds maximum size of 10MB." }
{ "error": "Corrupted or unreadable PDF file." }
```

---

### `GET /api/chat` — SSE Streaming

Stream an AI-generated answer grounded in document context.

**Query Parameters**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `userQuery` | string | ✅ | The user's natural language question |
| `fileName` | string | ✅ | Source PDF filename to query against |
| `topK` | number | ✅ | Number of chunks to retrieve (1–20) |
| `scoreThreshold` | number | ✅ | Minimum relevance score percentage (0–100) |


```

**SSE Event Stream**

```
# Token events (one per LLM output token)
data: {"type":"token","text":"The "}
data: {"type":"token","text":"patient "}

# Metadata event (sent once, after all tokens)
data: {"type":"metadata","sourcesUsed":3,"citations":[...]}

# Done signal
data: [DONE]
```

**Citation Object**
```json
{
  "id": 1,
  "sourceDocument": "patient_record.pdf",
  "pageNumber": 2,
  "exactSnippet": "Prescribed Medication: [REDACTED]...",
  "relevanceScore": "44.07%"
}
```

**No Results Response**
```
data: {"type":"token","text":"I wasn't able to find relevant information..."}
data: {"type":"metadata","sourcesUsed":0,"citations":[]}
data: [DONE]
```

**Error Event**
```
data: {"type":"error","message":"An error occurred while generating the response."}
```

---

## Usage Examples

### Upload a Document

```javascript
const formData = new FormData();
formData.append('file', pdfFile);

const res = await axios.post('http://localhost:9000/api/upload', formData);
console.log(`Indexed ${res.data.chunksIndexed} chunks from ${res.data.pages} pages`);
```

### Stream a Chat Response

```javascript
const params = new URLSearchParams({
  userQuery:       'What medications was the patient prescribed?',
  fileName:        'patient_record.pdf',
  topK:            '3',
  scoreThreshold:  '10',
});

const es = new EventSource(`http://localhost:9000/api/chat?${params}`);

es.onmessage = (e) => {
  if (e.data === '[DONE]') return es.close();

  const event = JSON.parse(e.data);

  if (event.type === 'token') {
    process.stdout.write(event.text);
  }
  if (event.type === 'metadata') {
    console.log(`\nSources: ${event.sourcesUsed}`);
    event.citations.forEach(c =>
      console.log(`  [${c.id}] ${c.sourceDocument} p.${c.pageNumber} — ${c.relevanceScore}`)
    );
  }
};
```

### Recommended Settings by Use Case

| Use Case | Top-K | Score Threshold |
|---|---|---|
| Precise medical record lookup | 3 | 30–40% |
| General document Q&A | 5 | 15–25% |
| Broad research / summarization | 10 | 10% |
| Highly specific single fact | 2 | 45–60% |

---

## HIPAA PII Middleware

`applyPIIMiddleware(text, source)` implements HIPAA Safe Harbor de-identification per **45 CFR §164.514(b)**.

### All 18 PHI Identifiers

| # | Identifier | Detection Method | Output |
|---|---|---|---|
| 1 | Names | NER — 4 patterns (labeled, titled, bare, Firstname-Lastname) | `[NAME REDACTED]` |
| 2 | Geographic (sub-state) | Regex — ZIP 5/9-digit, street address keywords | `[ZIP/ADDRESS REDACTED]` |
| 3 | All dates | Regex — MM/DD/YYYY, YYYY-MM-DD, Month DD YYYY | `[DATE REDACTED]` |
| 4 | Date of birth | Regex — labeled DOB with explicit date format | `[DOB REDACTED]` |
| 5 | Phone numbers | Regex — US formats + international (+1 to +999) | `[PHONE REDACTED]` |
| 6 | Fax numbers | Regex — labeled fax/facsimile keyword | `[FAX REDACTED]` |
| 7 | Email addresses | Regex — RFC-compliant pattern | `p***@domain.com` |
| 8 | URLs | Regex — http/https and www. prefix | `[URL REDACTED]` |
| 9 | SSN | Regex — with invalid prefix exclusions (000, 666, 900+) | `[SSN REDACTED]` |
| 10 | Medical record numbers | Regex — MRN/chart labeled context | `[MRN REDACTED]` |
| 11 | Health plan numbers | Regex — policy/member/group labeled | `[HEALTH PLAN ID REDACTED]` |
| 12 | Account / credit card | Regex — labeled accounts + 16-digit card | `****-****-****-1234` |
| 13 | Certificate / license | Regex — DEA, NPI, medical license labeled | `[LICENSE NUMBER REDACTED]` |
| 14 | Vehicle identifiers | Regex — VIN (17-char) and labeled plate | `[VIN/PLATE REDACTED]` |
| 15 | Device identifiers | Regex — serial/IMEI/device ID labeled | `[DEVICE ID REDACTED]` |
| 16 | IP addresses | Regex — IPv4 octet and IPv6 colon-hex | `[IP REDACTED]` |
| 17 | Biometric identifiers | Regex — labeled fingerprint/retinal/voice print | `[BIOMETRIC ID REDACTED]` |
| 18 | Full-face photos | Excluded at image ingestion | N/A |

### Three Sanitization Layers

```
Layer 1  userQuery     scrub PHI typed by the user before embedding
Layer 2  chunk[n]      scrub PHI in every retrieved chunk before LLM context
Layer 3  citation[n]   scrub PHI in snippets displayed in the frontend UI
```

### Name Detection — Two-Pass Algorithm

```
Pass 1 — Collect:   scan original text with all 4 NER patterns
                    build a Set of all matched tokens
                    e.g. "Rogers, Pamela" → {"Rogers, Pamela", "Rogers", "Pamela"}

Pass 2 — Replace:   apply all tokens as global word-boundary replacements
                    longest phrase first, then individual tokens
                    "Pamela" is redacted even when far from "Rogers" in the chunk
```

### Audit Log Format

```json
{
  "timestamp": "2024-06-02T10:23:41.000Z",
  "source":    "chunk[0]",
  "detectionCount": 5,
  "types": ["PATIENT_NAME", "SSN", "DATE", "PHONE", "EMAIL"]
}
```

> Original PHI values are **never** written to the audit log.

### Whitelist

| Term | Reason |
|---|---|
| `john doe` / `jane doe` | Standard anonymized placeholders |
| `patient x` / `test patient` | Test identifiers |
| `sample ssn` / `xxx-xx-xxxx` | Training material references |
| `n/a` / `unknown` | Standard non-value markers |

---

## Performance & Caching

### Load Test Results — Grafana k6

**Tool:** Grafana k6 | **Date:** February 27, 2026 | **Environment:** Local  
**Scenario:** 10 virtual users, 3-stage ramp-up over 2 minutes

#### Functional Checks

| Check | Result | Pass Rate |
|---|---|---|
| status is 200 | ✅ PASSED | 573 / 573 |
| stream completed successfully | ✅ PASSED | 573 / 573 |
| no backend errors | ✅ PASSED | 573 / 573 |
| http_req_failed < 5% | ✅ PASSED | 0.00% |

#### Response Time Metrics

| Metric | Avg | Median | p(90) | p(95) | Max |
|---|---|---|---|---|---|
| http_req_duration | 609 ms | 555 ms | 663 ms | 903 ms | 2.9 s |
| iteration_duration | 1.61 s | — | 1.66 s | 1.90 s | 3.91 s |
| http_req_failed | 0.00% | — | — | — | — |

#### Throughput

| Metric | Total | Rate |
|---|---|---|
| HTTP Requests | 573 | 4.75 req/s |
| Checks Executed | 1,719 | 14.26 / s |
| Data Received | 324 kB | 2.7 kB/s |
| Data Sent | 119 kB | 989 B/s |

**Overall Verdict: ✅ PASS** — 0 failures across 573 iterations at 10 concurrent users.

#### Key Observations

- **p(95) at 903 ms** — healthy for a streaming RAG pipeline. Recommended regression threshold: `p(95) < 1200ms`.
- **Max spike of 2.9 s** — consistent with cold-path behaviour (cache miss → Pinecone retrieval → LLM generation). Not indicative of systemic degradation.
- **Tight latency clustering** (min 522 ms, median 555 ms, p90 663 ms) — confirms Redis cache was frequently hit, flattening variance across users.

#### Next Load Test Recommendations

- Scale to 50–100 VUs to identify concurrency ceiling and determine whether Pinecone or LLM stream is the bottleneck
- Instrument k6 to record time-to-first-token (TTFT) per SSE iteration
- Add cache warm-up step at test start to better reflect production cache hit rates

### Redis Query Cache

| Property | Value |
|---|---|
| Cache key | `rag:{fileName}:{userQuery}` |
| TTL | 3600 seconds (1 hour) |
| Stores | Serialized Pinecone retrieval results (JSON) |
| Effect | Bypasses HuggingFace embedding + Pinecone search on repeat queries |

```
Cold path:  HuggingFace embed → Pinecone search → Redis SET → LLM stream
Warm path:  Redis GET → LLM stream
```

---

## Testing

**Environment:** Node.js / Jest — external services mocked  
**Overall Status:** 🟢 100% PASSING  
**Total Execution Time:** ~3.40 seconds

### Summary

| Suites | Tests | Passed | Failed | Areas Covered |
|---|---|---|---|---|
| 4 | 5 | 5 | 0 | Ingestion, Parsing, Chunking, Embedding, Vector Storage |

### Suite Results

#### 1. PDF Parsing Controller — `pdfparsing.test.js` ✅ PASS (6 ms)
Validated that the Express controller correctly accepts a multipart form file upload, triggers the PDF extraction utility, and responds with HTTP 200 without data loss.

#### 2. Chunking & Page Mapping — `textchunking.test.js` ✅ PASS (103 ms)
Validated the `RecursiveCharacterTextSplitter` logic and custom `-- X of Y --` footer parser. Confirmed that page numbers are mathematically assigned to every chunk's metadata with strict 384-dimensional vector integrity maintained.

#### 3. Embedding Generation — `embedding.test.js` ✅ PASS (101 ms)
Confirmed the system correctly maps text strings to `sentence-transformers/all-MiniLM-L6-v2` and packages the resulting 384-dimensional vectors with their corresponding metadata payloads.

#### 4. Vector Storage — `storage.test.js`
- ✅ PASS — Formatted payload uploaded to Pinecone successfully (146 ms)
- ✅ PASS — Database connection failure handled gracefully, expected error thrown (90 ms)

### Running Tests

```bash
cd backend

npm test                     # All suites
npm test -- --coverage       # With coverage report
npm test pdfparsing.test.js  # Single suite
```

---

## Sprint Delivery Log

| Sprint | Deliverable | Status |
|---|---|---|
| SD-2 | Git setup, Express backend, React frontend, MongoDB, `.env` config | ✅ Complete |
| SD-3 | Multer upload, pdf-parse extraction, file validation (10 MB, PDF-only), error handling | ✅ Complete |
| SD-4 | Pinecone account, index schema (384-dim, cosine), connection utilities | ✅ Complete |
| SD-5 | Recursive chunking, page number mapping, HuggingFace embeddings, Pinecone upsert | ✅ Complete |
| SD-6 | Jest test suites — PDF parsing, chunking, embedding, vector storage (5/5 passing) | ✅ Complete |
| SD-7 | Query embedding, cosine similarity, Top-K, score threshold, ranked results | ✅ Complete |
| SD-8 | LangChain RAG chain, Gemini 2.5 Flash, prompt template, error handling | ✅ Complete |
| SD-9 | Citation tracking, page numbers, exact snippets, relevance scores, deduplication | ✅ Complete |
| SD-10 | Hallucination guard, relevance threshold, fallback responses, uncertain query logging | ✅ Complete |
| SD-11 | SSE endpoint, token streaming, SSE headers, early disconnection handling | ✅ Complete |
| SD-12 | Drag-and-drop upload, progress indicators, status badges, error states, responsive UI | ✅ Complete |
| SD-13 | Chat UI, Markdown rendering, auto-scroll, typing indicators, copy-to-clipboard | ✅ Complete |
| SD-14 | HIPAA PII middleware (18 identifiers), NER, whitelist, audit log, policy document | ✅ Complete |
| SD-15 | Redis caching, regex safety caps, UI fixes, dark theme, load testing (573 req / 0% fail) | ✅ Complete |

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Commit: `git commit -m 'feat: add your feature'`
4. Push: `git push origin feature/your-feature`
5. Open a Pull Request

---



---

<div align="center">
  <sub>Built with LangChain · Pinecone · Gemini 2.5 Flash · React · HIPAA Safe Harbor (45 CFR §164.514(b))</sub>
</div>
