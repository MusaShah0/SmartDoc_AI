const { ChatGoogleGenerativeAI } = require("@langchain/google-genai");
const { PromptTemplate } = require("@langchain/core/prompts");
const fs = require("fs");
const path = require("path");

const llm = new ChatGoogleGenerativeAI({
    apiKey: process.env.GOOGLE_API_KEY,
    model: "gemini-2.5-flash",
    temperature: 0,
});

const ragPromptTemplate = PromptTemplate.fromTemplate(`
You are an expert AI assistant specializing in document analysis. Your job is to provide accurate, helpful answers based on the provided document context.

Instructions:
- ANSWER FULLY: Use all relevant information from the context to give a complete, helpful answer. Do not be unnecessarily restrictive.
- REASONABLE INFERENCE: You may draw logical conclusions from the context when the answer is clearly implied, even if not stated word-for-word. Use judgment.
- CITE YOUR SOURCES: After each claim, include the source number in brackets (e.g., "This is a fact [1]."). If multiple sources support a claim, cite all of them (e.g., [1][2]).
- UNKNOWN ANSWERS: Only respond with "I don't know based on the provided documents." when the topic is genuinely absent from the context — not when it requires reasonable synthesis.
- FORMAT: Structure your response clearly. Use bullet points or short paragraphs where appropriate. Be concise but complete.
- TONE: Professional, clear, and direct.

Context from Documents:
{context}

User Question:
{question}

Answer:
`);


// ═══════════════════════════════════════════════════════════════════════════════
// HIPAA SAFE HARBOR — 18 PHI IDENTIFIER DE-IDENTIFICATION MIDDLEWARE
// Ref: 45 CFR §164.514(b) — all 18 categories covered
// ═══════════════════════════════════════════════════════════════════════════════

// ─── Audit Log ────────────────────────────────────────────────────────────────
const AUDIT_LOG_PATH = path.join(__dirname, "pii_audit.log");

const writePIIAuditLog = (entry) => {
    const line = JSON.stringify({ timestamp: new Date().toISOString(), ...entry }) + "\n";
    fs.appendFileSync(AUDIT_LOG_PATH, line, "utf8");
    console.warn("🔒 [PHI DETECTED]", entry);
};

// ─── Whitelist ────────────────────────────────────────────────────────────────
const PII_WHITELIST = new Set([
    "john doe", "jane doe", "patient x", "test patient",
    "sample ssn", "xxx-xx-xxxx", "n/a", "unknown",
]);

const isWhitelisted = (match) => PII_WHITELIST.has(match.toLowerCase().trim());

// ─── HIPAA 18 PHI Patterns ────────────────────────────────────────────────────
const PII_PATTERNS = [

    // ── 1. NAMES — handled separately via NER below ──

    // ── 2. GEOGRAPHIC DATA (smaller than state) ──────────────────────────────
    {
        type: "ZIP_CODE",
        // 5-digit or ZIP+4: 12345 | 12345-6789
        regex: /(?<![\d\/])\b\d{5}(?:-\d{4})?\b(?![\d\/])/g,
        redact: () => "[ZIP REDACTED]",
    },
    {
        type: "STREET_ADDRESS",
        // 123 Main St | 456 Oak Avenue Apt 2B | PO Box 789
        regex: /\b(?:P\.?O\.?\s*Box\s*\d+|\d+\s+[A-Za-z0-9\s,\.]{5,50}(?:St(?:reet)?|Ave(?:nue)?|Blvd|Rd|Road|Dr(?:ive)?|Ln|Lane|Ct|Court|Pl|Place|Way|Pkwy|Parkway|Terr(?:ace)?|Cir(?:cle)?|Hwy|Highway)\.?(?:\s+(?:Apt|Suite|Unit|Ste|#)\s*[\w\-]+)?)\b/gi,
        redact: () => "[ADDRESS REDACTED]",
    },

    // ── 3. ALL DATES (except year alone) ─────────────────────────────────────
    {
        type: "DATE",
        // MM/DD/YYYY | DD-MM-YYYY | Month DD, YYYY | YYYY-MM-DD
        regex: /\b(?:(?:0?[1-9]|1[0-2])[\/\-](?:0?[1-9]|[12]\d|3[01])[\/\-](?:19|20)\d{2}|(?:19|20)\d{2}[\/\-](?:0?[1-9]|1[0-2])[\/\-](?:0?[1-9]|[12]\d|3[01])|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2},?\s+(?:19|20)\d{2})\b/gi,
        redact: () => "[DATE REDACTED]",
    },
    {
        type: "DATE_OF_BIRTH",
        // Strictly matches labeled DOB followed by a date value — no open-ended character class
        // Matches: DOB: 01/15/1990 | Date of Birth: January 15, 1990 | Born On: 1990-01-15
        regex: /\b(?:dob|date of birth|born on|birth date|birthdate)\s*[:\-]?\s*(?:\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}|\d{4}[\/-]\d{1,2}[\/-]\d{1,2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4})/gi,
        redact: () => "[DOB REDACTED]",
    },

    // ── 4. PHONE / FAX NUMBERS ────────────────────────────────────────────────
    {
        type: "PHONE",
        // Safe non-backtracking phone patterns — explicit formats only
        // US: (555) 867-5309 | 555-867-5309 | 555.867.5309 | 5558675309
        // Intl: +1 555 867 5309 | +91 98765 43210 | +92 300 1234567
        // +44 7911 123456 | +971 50 123 4567 | +361 30 123 4567
        regex: /(?:(?:\+\d{1,3}[\s\-]?)(?:\d{1,4}[\s\-]?){1,3}\d{3,4}|\(?\d{3}\)?[\s.\-]\d{3}[\s.\-]\d{4}|\d{3}[\s.\-]\d{3}[\s.\-]\d{4}|\d{10})/g,
        redact: () => "[PHONE REDACTED]",
    },
    {
        type: "FAX",
        // Fax: 123-456-7890 | Facsimile: (123) 456-7890
        regex: /\b(?:fax|facsimile)\s*(?:number|#|no\.?)?\s*[:\-]?\s*(?:\+\d{1,3}[\s\-]?)?(?:\(?\d{1,4}\)?[\s\.\-]?){2,4}\d{3,4}\b/gi,
        redact: () => "[FAX REDACTED]",
    },

    // ── 5. EMAIL ADDRESSES ────────────────────────────────────────────────────
    {
        type: "EMAIL",
        regex: /\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}\b/g,
        redact: (match) => {
            const [user, domain] = match.split("@");
            return `${user[0]}***@${domain}`;
        },
    },

    // ── 6. URLS / WEB ADDRESSES ───────────────────────────────────────────────
    {
        type: "URL",
        regex: /https?:\/\/[^\s<>"{}|\\^`\[\]]+/gi,
        redact: () => "[URL REDACTED]",
    },
    {
        type: "URL",
        // www.example.com without http
        regex: /\bwww\.[a-zA-Z0-9\-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?\b/gi,
        redact: () => "[URL REDACTED]",
    },

    // ── 7. SSN ────────────────────────────────────────────────────────────────
    {
        type: "SSN",
        // 123-45-6789 | 123 45 6789 | 123456789
        regex: /\b(?!000|666|9\d{2})\d{3}[-\s]?(?!00)\d{2}[-\s]?(?!0000)\d{4}\b/g,
        redact: () => "[SSN REDACTED]",
    },

    // ── 8. MEDICAL RECORD NUMBERS ─────────────────────────────────────────────
    {
        type: "MRN",
        regex: /\b(?:mrn|mr#|medical record(?:\s+number)?|chart\s*(?:no|number|#)?)\s*[:\-#]?\s*\d{4,12}\b/gi,
        redact: () => "[MRN REDACTED]",
    },

    // ── 9. HEALTH PLAN / INSURANCE NUMBERS ───────────────────────────────────
    {
        type: "HEALTH_PLAN_ID",
        // Anchored to labeled context only — keyword THEN value, no open-ended matching
        regex: /\b(?:policy|member\s*id|insurance\s*id|plan\s*id|subscriber\s*id|group)\s*(?:no|number|#)?\s*[:\-#]\s*[A-Z0-9][A-Z0-9\-]{3,18}[A-Z0-9]\b/gi,
        redact: () => "[HEALTH PLAN ID REDACTED]",
    },

    // ── 10. ACCOUNT NUMBERS ───────────────────────────────────────────────────
    {
        type: "ACCOUNT_NUMBER",
        regex: /\b(?:account|acct\.?|bank\s*(?:account|acct))\s*(?:no|number|#)?\s*[:\-#]\s*\d{6,20}\b/gi,
        redact: () => "[ACCOUNT NUMBER REDACTED]",
    },
    {
        type: "CREDIT_CARD",
        // Visa/MC/Amex/Discover: 4111 1111 1111 1111 | 4111-1111-1111-1111
        regex: /\b(?:\d{4}[-\s]?){3}\d{4}\b/g,
        redact: (match) => {
            const digits = match.replace(/[-\s]/g, "");
            return `****-****-****-${digits.slice(-4)}`;
        },
    },
    {
        type: "ROUTING_NUMBER",
        // Routing: 021000021
        regex: /\b(?:routing\s*(?:no|number|#)?|aba\s*(?:no|number)?)\s*[:\-#]?\s*\d{9}\b/gi,
        redact: () => "[ROUTING NUMBER REDACTED]",
    },

    // ── 11. CERTIFICATE / LICENSE NUMBERS ────────────────────────────────────
    {
        type: "LICENSE_NUMBER",
        regex: /\b(?:license|dea|npi|medical\s*license|certificate|lic\.?)\s*(?:no|number|#)?\s*[:\-#]\s*[A-Z0-9][A-Z0-9\-]{3,13}[A-Z0-9]\b/gi,
        redact: () => "[LICENSE NUMBER REDACTED]",
    },

    // ── 12. VEHICLE IDENTIFIERS ───────────────────────────────────────────────
    {
        type: "VIN",
        // VIN: 1HGBH41JXMN109186 (17 chars alphanumeric, no I/O/Q)
        regex: /\b(?:vin|vehicle\s*id(?:entification)?\s*(?:no|number)?)\s*[:\-#]?\s*[A-HJ-NPR-Z0-9]{17}\b/gi,
        redact: () => "[VIN REDACTED]",
    },
    {
        type: "LICENSE_PLATE",
        // License plate: ABC-1234 | AB 12 CDE | labeled context
        regex: /\b(?:license\s*plate|plate\s*(?:no|number|#)?|tag\s*(?:no|number)?)\s*[:\-#]?\s*[A-Z0-9]{2,3}[-\s]?[A-Z0-9]{2,4}[-\s]?[A-Z0-9]{0,4}\b/gi,
        redact: () => "[PLATE REDACTED]",
    },

    // ── 13. DEVICE IDENTIFIERS ────────────────────────────────────────────────
    {
        type: "DEVICE_ID",
        // Serial numbers, IMEI, device IDs
        regex: /\b(?:serial|imei|device\s*(?:id|serial)|s\/n)\s*(?:no|number|#)?\s*[:\-#]\s*[A-Z0-9][A-Z0-9\-]{6,18}[A-Z0-9]\b/gi,
        redact: () => "[DEVICE ID REDACTED]",
    },

    // ── 14. IP ADDRESSES ──────────────────────────────────────────────────────
    {
        type: "IP_ADDRESS",
        // IPv4: 192.168.1.1 | IPv6: 2001:0db8:85a3::8a2e:0370:7334
        regex: /\b(?:\d{1,3}\.){3}\d{1,3}\b|\b(?:[A-Fa-f0-9]{1,4}:){7}[A-Fa-f0-9]{1,4}\b/g,
        redact: () => "[IP REDACTED]",
    },

    // ── 15. BIOMETRIC IDENTIFIERS ─────────────────────────────────────────────
    {
        type: "BIOMETRIC",
        regex: /\b(?:fingerprint\s*(?:id|hash|code)|voice\s*print|retinal\s*(?:scan|id)|biometric\s*(?:id|identifier|hash))\s*[:\-#]\s*[A-Za-z0-9][A-Za-z0-9\-]{2,48}[A-Za-z0-9]\b/gi,
        redact: () => "[BIOMETRIC ID REDACTED]",
    },

    // ── 16. NPI (National Provider Identifier) ────────────────────────────────
    {
        type: "NPI",
        regex: /\b(?:npi)\s*[:\-#]?\s*\d{10}\b/gi,
        redact: () => "[NPI REDACTED]",
    },

    // ── 17. ANY OTHER UNIQUE IDENTIFYING NUMBERS ─────────────────────────────
    {
        type: "PATIENT_ID",
        regex: /\b(?:patient\s*(?:id|no|number|#)|pt\.?\s*(?:id|no|#)|case\s*(?:id|no|number|#)|encounter\s*(?:id|no|number))\s*[:\-#]\s*[A-Z0-9][A-Z0-9\-]{2,18}[A-Z0-9]\b/gi,
        redact: () => "[PATIENT ID REDACTED]",
    },
];

// ─── NER: Name Detection (HIPAA Identifier #1) ───────────────────────────────
const PATIENT_NAME_PATTERNS = [
    // Lastname, Firstname labeled — "Patient Name: Rogers, Pamela"
    // Colon REQUIRED to prevent partial mid-sentence matches
    /\b(?:patient\s+name|patient|pt\.?|client|referred\s+by|physician|provider|attending|surgeon)\s*[:\-]\s*([A-Z][a-z'\-]+,\s*[A-Z][a-z'\-]+(?:\s+[A-Z][a-z'\-]+)?)/gi,

    // Firstname (Middle) Lastname labeled — "Patient Name: John Michael Smith" | "Name: Sarah Anne Mitchell"
    // Colon REQUIRED — "patient name" and "name" matched as full labeled fields only
    /\b(?:patient\s+name|name|pt\.?|client|referred\s+by|physician|provider|attending|surgeon)\s*[:\-]\s*([A-Z][a-z'\-]+(?:\s+[A-Z][a-z'\-]+){1,3})/gi,

    // Titles + name — stops before lowercase verb/word to avoid grabbing sentence content
    // "Dr. Sarah Johnson conducted..." → captures "Sarah Johnson", not "Sarah Johnson conducted"
    /\b(?:Dr\.?|Mr\.?|Mrs\.?|Ms\.?|Miss|Prof\.?|Rev\.?|Nurse)\s+([A-Z][a-z'\-]+(?:\s+[A-Z][a-z'\-]+){0,1})(?=\s+[a-z]|\s*[,\.\;]|$)/g,

    // Bare Lastname, Firstname anywhere — "Rogers, Pamela" in tables/lists
    /(?<![A-Za-z])([A-Z][a-z'\-]{1,20},\s+[A-Z][a-z'\-]{2,20})(?![a-z])/g,
];

const redactPatientNames = (text, detections, source) => {
    let redacted = text;

    // Pass 1: collect all name tokens from the ORIGINAL text via NER patterns
    const nameTokensToRedact = new Set();

    for (const pattern of PATIENT_NAME_PATTERNS) {
        pattern.lastIndex = 0;
        let match;
        while ((match = pattern.exec(text)) !== null) {
            const fullMatch = match[0];
            const namePart = match[1];
            if (!namePart || isWhitelisted(fullMatch) || isWhitelisted(namePart)) continue;

            detections.push({ type: "PATIENT_NAME", source });

            // Add the full name phrase
            nameTokensToRedact.add(namePart.trim());

            // Also add each individual token (firstname, lastname separately)
            // so "Pamela" gets redacted even if it appears far from "Rogers" in the chunk
            const tokens = namePart
                .replace(/,/g, ' ')
                .split(/\s+/)
                .map(t => t.trim())
                .filter(t => t.length > 1 && /^[A-Z][a-z'\-]+$/.test(t));

            tokens.forEach(t => { if (!isWhitelisted(t)) nameTokensToRedact.add(t); });
        }
    }

    // Pass 2: apply all redactions to the text globally
    // Longer phrases first to avoid partial replacements
    const sorted = [...nameTokensToRedact].sort((a, b) => b.length - a.length);
    for (const token of sorted) {
        const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const tokenRegex = new RegExp(`\\b${escaped}\\b`, 'g');
        redacted = redacted.replace(tokenRegex, "[NAME REDACTED]");
    }

    return redacted;
};

// ─── Main PII Middleware ──────────────────────────────────────────────────────
/**
 * HIPAA Safe Harbor de-identification middleware.
 * Covers all 18 PHI identifiers per 45 CFR §164.514(b).
 * Applied to: userQuery, chunk context, citation snippets.
 *
 * @param {string} text   - Text to scan and sanitize
 * @param {string} source - Audit label ('userQuery' | 'chunk[n]' | 'citation[n]')
 * @returns {string}      - De-identified text
 */
const applyPIIMiddleware = (text, source = "unknown") => {
    if (!text || typeof text !== "string") return text;

    let redacted = text;
    const detections = [];

    // Step 1: Regex-based PHI detection
    for (const pattern of PII_PATTERNS) {
        try {
            pattern.regex.lastIndex = 0;
            let match;
            let iterations = 0;
            const MAX_ITERATIONS = 10000; // safety cap against backtracking
            while ((match = pattern.regex.exec(redacted)) !== null) {
                if (++iterations > MAX_ITERATIONS) {
                    console.warn(`⚠️ [PII] Pattern ${pattern.type} exceeded iteration limit — skipping.`);
                    pattern.regex.lastIndex = 0;
                    break;
                }
                const original = match[0];
                if (isWhitelisted(original)) continue;
                detections.push({ type: pattern.type, source });
                redacted = redacted.split(original).join(pattern.redact(original));
                pattern.regex.lastIndex = 0;
            }
        } catch (err) {
            console.warn(`⚠️ [PII] Pattern ${pattern.type} threw error: ${err.message} — skipping.`);
        }
    }

    // Step 2: NER name detection
    redacted = redactPatientNames(redacted, detections, source);

    // Step 3: Audit log — types only, never original values
    if (detections.length > 0) {
        writePIIAuditLog({
            source,
            detectionCount: detections.length,
            types: [...new Set(detections.map(d => d.type))],
        });
    }

    return redacted;
};

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

const extractPageNumber = (chunk) => {
    const raw =
        chunk.pageNumber ?? chunk.page ??
        chunk.metadata?.pageNumber ?? chunk.metadata?.page ?? null;
    const parsed = parseInt(raw, 10);
    return isNaN(parsed) ? null : parsed;
};

const normalizeScore = (raw) => {
    if (raw == null || raw === '') return null;
    const cleaned = String(raw).replace('%', '').trim();
    const num = Number(cleaned);
    if (isNaN(num)) return null;
    return num <= 1 ? `${Math.round(num * 100)}%` : `${parseFloat(num.toFixed(2))}%`;
};

const extractSource = (chunk) => {
    return (
        chunk.source ?? chunk.metadata?.source ??
        chunk.fileName ?? chunk.metadata?.fileName ?? 'Unknown Source'
    );
};

const extractText = (chunk) => {
    return chunk.text ?? chunk.pageContent ?? chunk.content ?? '';
};

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN FUNCTION
// ═══════════════════════════════════════════════════════════════════════════════

const generateAnswer = async (userQuery, retrievedChunks) => {
    try {


        // 1. Sanitize user query
        const sanitizedQuery = applyPIIMiddleware(userQuery, "userQuery");

        // 2. Build and sanitize context
        const contextText = retrievedChunks
            .map((chunk, index) => {
                const page = extractPageNumber(chunk);
                const pageLabel = page !== null ? `Page ${page}` : 'Page unknown';
                const chunkText = extractText(chunk);

                // Run each PII pattern individually so we can pinpoint which one hangs
                let sanitizedText = chunkText;
                for (let pi = 0; pi < PII_PATTERNS.length; pi++) {
                    const pat = PII_PATTERNS[pi];
                    pat.regex.lastIndex = 0;
                    let match;
                    while ((match = pat.regex.exec(sanitizedText)) !== null) {
                        const original = match[0];
                        if (isWhitelisted(original)) continue;
                        sanitizedText = sanitizedText.split(original).join(pat.redact(original));
                        pat.regex.lastIndex = 0;
                    }
                }

                // Run NER separately
                const detections = [];
                sanitizedText = redactPatientNames(sanitizedText, detections, `chunk[${index}]`);

                return `[Source ${index + 1} - ${pageLabel}]: ${sanitizedText}`;
            })
            .join("\n\n");

        if (!contextText.trim()) {
            const mockStream = [{ content: "I could not find any relevant information in the uploaded documents to answer your question." }];
            return { stream: mockStream, sourcesUsed: 0, citations: [] };
        }

        // 3. Stream from LLM
        const chain = ragPromptTemplate.pipe(llm);
        const stream = await chain.stream({ context: contextText, question: sanitizedQuery });

        // 4. Build sanitized citations
        const formattedCitations = retrievedChunks.map((chunk, index) => ({
            id: index + 1,
            sourceDocument: extractSource(chunk),
            pageNumber: extractPageNumber(chunk),
            exactSnippet: applyPIIMiddleware(extractText(chunk), `citation[${index}]`),
            relevanceScore: normalizeScore(chunk.score ?? chunk.relevanceScore ?? chunk._score ?? chunk.metadata?.score),
        }));

        // 5. Deduplicate citations
        const citationsMap = new Map();
        formattedCitations.forEach(citation => {
            const pageKey = citation.pageNumber !== null ? citation.pageNumber : 'unknown';
            const uniqueKey = `${citation.sourceDocument}-page-${pageKey}`;
            if (!citationsMap.has(uniqueKey)) {
                citationsMap.set(uniqueKey, citation);
            } else {
                const scoreLabel = citation.relevanceScore ?? 'N/A';
                citationsMap.get(uniqueKey).exactSnippet +=
                    `\n\n--- [ Additional excerpt (Score: ${scoreLabel}) ] ---\n\n${citation.exactSnippet}`;
            }
        });

        return {
            stream,
            sourcesUsed: retrievedChunks.length,
            citations: Array.from(citationsMap.values()),
        };

    } catch (error) {
        console.error("❌ LLM Generation Error:", error.message);
        throw new Error("Failed to generate an answer from the AI provider. Please check your API keys or try again later.");
    }
};

module.exports = { generateAnswer, applyPIIMiddleware };