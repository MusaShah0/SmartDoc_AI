import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
    Send, Copy, Check, FileText, ArrowLeft,
    BookOpen, ChevronDown, ChevronUp, Sparkles, AlertTriangle, X, Hash,
} from 'lucide-react';

// ─── Typing Indicator ────────────────────────────────────────────────────────
function TypingIndicator() {
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '14px 18px' }}>
            {[0, 1, 2].map(i => (
                <span key={i} style={{
                    width: '6px', height: '6px', borderRadius: '50%',
                    background: '#6366f1',
                    animation: `typingBounce 1.2s ease-in-out ${i * 0.2}s infinite`,
                    display: 'block',
                }} />
            ))}
        </div>
    );
}

// ─── Citation Card ────────────────────────────────────────────────────────────
// Handles the rich citation object: { id, sourceDocument, pageNumber, exactSnippet, relevanceScore }
function CitationCard({ citation }) {
    const [expanded, setExpanded] = useState(false);

    // Safely handle both plain strings (fallback) and rich objects
    if (typeof citation === 'string') {
        return (
            <span style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                padding: '2px 8px',
                background: 'rgba(99,102,241,0.12)',
                border: '1px solid rgba(99,102,241,0.25)',
                borderRadius: '20px',
                fontFamily: 'DM Mono, monospace',
                fontSize: '10px', color: '#818cf8',
                whiteSpace: 'nowrap',
            }}>
                <BookOpen size={9} /> {citation}
            </span>
        );
    }

    // Score comes as a formatted string e.g. "48.90%" — render directly, no math needed

    return (
        <div style={{
            marginTop: '4px',
            background: 'rgba(99,102,241,0.06)',
            border: '1px solid rgba(99,102,241,0.18)',
            borderRadius: '8px',
            overflow: 'hidden',
            fontSize: '12px',
        }}>
            {/* Citation header row */}
            <div
                onClick={() => setExpanded(v => !v)}
                style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '7px 12px', cursor: 'pointer',
                    gap: '8px',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    {/* Source number badge */}
                    <span style={{
                        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                        width: '18px', height: '18px', borderRadius: '5px',
                        background: 'rgba(99,102,241,0.2)',
                        fontFamily: 'DM Mono, monospace', fontSize: '10px',
                        color: '#818cf8', fontWeight: 700, flexShrink: 0,
                    }}>{citation.id}</span>

                    <span style={{
                        fontFamily: 'DM Mono, monospace', fontSize: '11px', color: '#94a3b8',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                        {citation.sourceDocument}
                    </span>

                    <span style={{
                        fontFamily: 'DM Mono, monospace', fontSize: '10px',
                        color: '#475569', flexShrink: 0,
                    }}>
                        p.{citation.pageNumber}
                    </span>

                    {citation.relevanceScore != null && (
                        <span style={{
                            fontFamily: 'DM Mono, monospace', fontSize: '10px',
                            color: '#34d399',
                            flexShrink: 0,
                        }}>
                            {citation.relevanceScore}
                        </span>
                    )}
                </div>

                <span style={{ color: '#475569', flexShrink: 0 }}>
                    {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </span>
            </div>

            {/* Expanded snippet */}
            {expanded && (
                <div style={{
                    borderTop: '1px solid rgba(99,102,241,0.1)',
                    padding: '10px 12px',
                    fontFamily: 'DM Mono, monospace', fontSize: '11px',
                    color: '#64748b', lineHeight: 1.6,
                    maxHeight: '140px', overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                }}>
                    {citation.exactSnippet}
                </div>
            )}
        </div>
    );
}

// ─── Message Bubble ──────────────────────────────────────────────────────────
function MessageBubble({ message }) {
    const [copied, setCopied] = useState(false);
    const [showCitations, setShowCitations] = useState(false);

    if (!message || !message.role) return null;
    const isUser = message.role === 'user';

    const handleCopy = () => {
        navigator.clipboard.writeText(message.content).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    const hasCitations = message.citations?.length > 0;

    return (
        <div style={{
            display: 'flex',
            flexDirection: isUser ? 'row-reverse' : 'row',
            alignItems: 'flex-start',
            gap: '10px',
            animation: 'msgFadeIn 0.25s ease-out',
            marginBottom: '8px',
        }}>
            {/* Avatar */}
            <div style={{
                width: '32px', height: '32px', borderRadius: '10px',
                flexShrink: 0, marginTop: '2px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: isUser ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'rgba(255,255,255,0.05)',
                border: isUser ? 'none' : '1px solid rgba(99,102,241,0.2)',
            }}>
                {isUser
                    ? <span style={{ fontFamily: 'Syne, sans-serif', fontSize: '12px', fontWeight: 700, color: 'white' }}>U</span>
                    : <Sparkles size={14} color="#818cf8" />
                }
            </div>

            {/* Bubble + citations */}
            <div style={{ maxWidth: isUser ? '72%' : '80%' }}>
                <div style={{
                    padding: isUser ? '10px 16px' : '14px 18px',
                    borderRadius: isUser ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                    background: isUser ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'rgba(255,255,255,0.04)',
                    border: isUser ? 'none' : '1px solid rgba(255,255,255,0.08)',
                    color: '#e2e8f0', fontSize: '14px', lineHeight: 1.7,
                    fontFamily: isUser ? 'Syne, sans-serif' : 'inherit',
                    boxShadow: isUser ? '0 4px 16px rgba(99,102,241,0.3)' : '0 2px 8px rgba(0,0,0,0.2)',
                }}>
                    {isUser ? (
                        <p style={{ margin: 0 }}>{message.content}</p>
                    ) : (
                        <div className="markdown-body">
                            {/* Show typing dots when streaming but no content yet */}
                            {message.isStreaming && !message.content ? (
                                <TypingIndicator />
                            ) : (
                                <>
                                    <ReactMarkdown
                                        remarkPlugins={[remarkGfm]}
                                        components={{
                                            p: ({ children }) => <p style={{ margin: '0 0 10px', lineHeight: 1.75 }}>{children}</p>,
                                            h1: ({ children }) => <h1 style={{ fontFamily: 'Syne, sans-serif', fontSize: '18px', fontWeight: 700, color: '#f1f5f9', margin: '16px 0 8px', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '6px' }}>{children}</h1>,
                                            h2: ({ children }) => <h2 style={{ fontFamily: 'Syne, sans-serif', fontSize: '16px', fontWeight: 700, color: '#f1f5f9', margin: '14px 0 6px' }}>{children}</h2>,
                                            h3: ({ children }) => <h3 style={{ fontFamily: 'Syne, sans-serif', fontSize: '14px', fontWeight: 600, color: '#cbd5e1', margin: '12px 0 4px' }}>{children}</h3>,
                                            ul: ({ children }) => <ul style={{ margin: '8px 0', paddingLeft: '20px', listStyleType: 'none' }}>{children}</ul>,
                                            ol: ({ children }) => <ol style={{ margin: '8px 0', paddingLeft: '22px', color: '#94a3b8' }}>{children}</ol>,
                                            li: ({ children, ordered }) => (
                                                <li style={{ margin: '4px 0', color: '#cbd5e1', display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                                                    {!ordered && <span style={{ flexShrink: 0, marginTop: '7px', width: '5px', height: '5px', borderRadius: '50%', background: '#6366f1', display: 'inline-block' }} />}
                                                    <span>{children}</span>
                                                </li>
                                            ),
                                            code: ({ inline, children }) => inline
                                                ? <code style={{ fontFamily: 'DM Mono, monospace', fontSize: '12px', background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', padding: '1px 6px', borderRadius: '4px', border: '1px solid rgba(99,102,241,0.2)' }}>{children}</code>
                                                : <code style={{ fontFamily: 'DM Mono, monospace', fontSize: '12px', color: '#a5b4fc', display: 'block' }}>{children}</code>,
                                            pre: ({ children }) => (
                                                <pre style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '8px', padding: '14px 16px', overflowX: 'auto', margin: '10px 0', fontFamily: 'DM Mono, monospace', fontSize: '12px' }}>{children}</pre>
                                            ),
                                            blockquote: ({ children }) => (
                                                <blockquote style={{ borderLeft: '3px solid #6366f1', paddingLeft: '12px', margin: '10px 0', color: '#94a3b8', fontStyle: 'italic' }}>{children}</blockquote>
                                            ),
                                            strong: ({ children }) => <strong style={{ color: '#f1f5f9', fontWeight: 700 }}>{children}</strong>,
                                            em: ({ children }) => <em style={{ color: '#a5b4fc' }}>{children}</em>,
                                            a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" style={{ color: '#818cf8', textDecoration: 'underline', textDecorationStyle: 'dotted' }}>{children}</a>,
                                            hr: () => <hr style={{ border: 'none', borderTop: '1px solid rgba(255,255,255,0.08)', margin: '14px 0' }} />,
                                            table: ({ children }) => <table style={{ width: '100%', borderCollapse: 'collapse', margin: '10px 0', fontSize: '13px' }}>{children}</table>,
                                            th: ({ children }) => <th style={{ padding: '8px 12px', background: 'rgba(99,102,241,0.1)', color: '#a5b4fc', fontFamily: 'Syne, sans-serif', fontWeight: 600, textAlign: 'left', borderBottom: '1px solid rgba(99,102,241,0.2)', fontSize: '11px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{children}</th>,
                                            td: ({ children }) => <td style={{ padding: '8px 12px', borderBottom: '1px solid rgba(255,255,255,0.05)', color: '#cbd5e1' }}>{children}</td>,
                                        }}
                                    >
                                        {message.content || ''}
                                    </ReactMarkdown>
                                    {/* Blinking cursor while tokens are streaming */}
                                    {message.isStreaming && (
                                        <span style={{
                                            display: 'inline-block', width: '2px', height: '14px',
                                            background: '#6366f1', borderRadius: '1px',
                                            animation: 'cursorBlink 0.8s ease-in-out infinite',
                                            verticalAlign: 'middle', marginLeft: '2px',
                                        }} />
                                    )}
                                </>
                            )}
                        </div>
                    )}
                </div>

                {/* Copy + Citations row — shown after streaming completes */}
                {!isUser && !message.isStreaming && message.content && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px', paddingLeft: '4px' }}>

                        {/* Copy button — inline, always visible */}
                        <button
                            onClick={handleCopy}
                            title="Copy response"
                            style={{
                                display: 'flex', alignItems: 'center', gap: '5px',
                                padding: '4px 10px',
                                background: 'none',
                                border: '1px solid rgba(255,255,255,0.08)',
                                borderRadius: '20px',
                                cursor: 'pointer',
                                color: copied ? '#34d399' : '#475569',
                                fontFamily: 'DM Mono, monospace', fontSize: '10px',
                                transition: 'all 0.15s',
                            }}
                            onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(99,102,241,0.3)'; e.currentTarget.style.color = '#818cf8'; }}
                            onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = copied ? '#34d399' : '#475569'; }}
                        >
                            {copied ? <Check size={11} /> : <Copy size={11} />}
                            {copied ? 'Copied' : 'Copy'}
                        </button>

                        {/* Citations toggle */}
                        {hasCitations && (
                            <button
                                onClick={() => setShowCitations(v => !v)}
                                style={{
                                    display: 'flex', alignItems: 'center', gap: '5px',
                                    background: 'none', border: '1px solid rgba(99,102,241,0.2)',
                                    borderRadius: '20px', padding: '4px 10px',
                                    color: '#6366f1', cursor: 'pointer',
                                    fontFamily: 'DM Mono, monospace', fontSize: '10px',
                                    transition: 'all 0.15s',
                                }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(99,102,241,0.08)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'none'}
                            >
                                <Hash size={10} />
                                {message.citations.length} source{message.citations.length !== 1 ? 's' : ''}
                                {showCitations ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
                            </button>
                        )}
                    </div>
                )}

                {/* Expanded citations list */}
                {!isUser && showCitations && hasCitations && (
                    <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {message.citations.map((c, i) => (
                            <CitationCard key={i} citation={c} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

// ─── Sources Summary Bar ──────────────────────────────────────────────────────
function SourcesBar({ sourcesUsed }) {
    if (!sourcesUsed) return null;
    return (
        <div style={{
            margin: '0 0 16px',
            padding: '8px 14px',
            background: 'rgba(99,102,241,0.06)',
            border: '1px solid rgba(99,102,241,0.15)',
            borderRadius: '10px',
            display: 'flex', alignItems: 'center', gap: '8px',
        }}>
            <BookOpen size={12} color="#6366f1" />
            <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', color: '#64748b' }}>
                Retrieved <span style={{ color: '#818cf8' }}>{sourcesUsed}</span> chunk{sourcesUsed !== 1 ? 's' : ''} from the document
            </span>
        </div>
    );
}

// ─── Main Chat Window ────────────────────────────────────────────────────────
export default function ChatWindow() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const docName = decodeURIComponent(searchParams.get('file') || '');
    const topK = Number(searchParams.get('topK') || 3);
    const scoreThreshold = Number(searchParams.get('score') || 0.5);

    // ✅ All hooks before any early return
    const [messages, setMessages] = useState([]);
    const [userQuery, setUserQuery] = useState('');
    const [isStreaming, setIsStreaming] = useState(false);
    const [error, setError] = useState(null);
    const [sourcesUsed, setSourcesUsed] = useState(null);
    const eventSourceRef = useRef(null);
    const bottomRef = useRef(null);
    const textareaRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        return () => { eventSourceRef.current?.close(); };
    }, []);

    // ✅ Early return after all hooks
    if (!docName) {
        navigate('/');
        return null;
    }

    const handleTextareaChange = (e) => {
        setUserQuery(e.target.value);
        e.target.style.height = 'auto';
        e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px';
    };

    const sendMessage = () => {
        const query = userQuery.trim();
        if (!query || isStreaming) return;

        setUserQuery('');
        setError(null);
        setSourcesUsed(null);
        if (textareaRef.current) textareaRef.current.style.height = 'auto';

        const userMsg = { id: Date.now(), role: 'user', content: query };
        setMessages(prev => [...prev, userMsg]);

        const aiMsgId = Date.now() + 1;
        setMessages(prev => [...prev, {
            id: aiMsgId, role: 'assistant',
            content: '', isStreaming: true, citations: [],
        }]);
        setIsStreaming(true);

        // Build query string — backend reads from req.query
        const params = new URLSearchParams({
            userQuery: query,
            fileName: docName,
            topK: String(topK),
            scoreThreshold: String(scoreThreshold),
        });

        const es = new EventSource(`http://localhost:9000/api/chat?${params.toString()}`);
        eventSourceRef.current = es;

        es.onmessage = (e) => {
            const raw = e.data;

            if (raw === '[DONE]') {
                es.close();
                eventSourceRef.current = null;
                setMessages(prev => prev.map(m =>
                    m.id === aiMsgId ? { ...m, isStreaming: false } : m
                ));
                setIsStreaming(false);
                return;
            }

            try {
                const parsed = JSON.parse(raw);

                if (parsed.type === 'metadata') {
                    // sourcesUsed is a number, citations is array of rich objects
                    setSourcesUsed(parsed.sourcesUsed);
                    setMessages(prev => prev.map(m =>
                        m.id === aiMsgId ? { ...m, citations: parsed.citations || [] } : m
                    ));

                } else if (parsed.type === 'token') {
                    // LangChain streams chunk.content as a string
                    const text = typeof parsed.text === 'string' ? parsed.text : '';
                    if (text) {
                        setMessages(prev => prev.map(m =>
                            m.id === aiMsgId ? { ...m, content: m.content + text } : m
                        ));
                    }

                } else if (parsed.type === 'error') {
                    throw new Error(parsed.message);
                }
            } catch (err) {
                if (err.message !== 'error') {
                    setError(err.message);
                    es.close();
                    eventSourceRef.current = null;
                    setMessages(prev => prev.map(m =>
                        m.id === aiMsgId ? { ...m, isStreaming: false } : m
                    ));
                    setIsStreaming(false);
                }
            }
        };

        es.onerror = () => {
            es.close();
            eventSourceRef.current = null;
            setError('Connection lost. Check that your backend is running on port 9000.');
            setMessages(prev => prev.map(m =>
                m.id === aiMsgId ? { ...m, isStreaming: false } : m
            ));
            setIsStreaming(false);
        };
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const isEmpty = messages.length === 0;

    return (
        <div style={{
            minHeight: '100vh', width: '100%', background: '#060a14',
            backgroundImage: 'radial-gradient(ellipse 80% 50% at 50% -20%, rgba(99,102,241,0.1), transparent)',
            display: 'flex', flexDirection: 'column',
            fontFamily: "'DM Sans', 'Segoe UI', sans-serif", overflow: 'hidden',
        }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:ital,wght@0,300;0,400;0,500;0,600;1,400&family=Syne:wght@500;600;700;800&display=swap');
                * { box-sizing: border-box; }
                @keyframes msgFadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
                @keyframes typingBounce { 0%, 60%, 100% { transform: translateY(0); opacity: 0.4; } 30% { transform: translateY(-6px); opacity: 1; } }
                @keyframes cursorBlink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
                @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
                ::-webkit-scrollbar { width: 4px; }
                ::-webkit-scrollbar-track { background: transparent; }
                ::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.25); border-radius: 4px; }
                .chat-textarea { flex: 1; background: none; border: none; outline: none; resize: none; color: #e2e8f0; font-family: 'DM Sans', sans-serif; font-size: 14px; line-height: 1.6; padding: 0; min-height: 24px; max-height: 160px; overflow-y: auto; scrollbar-width: thin; }
                .chat-textarea::placeholder { color: #475569; }
                .chat-textarea:disabled { opacity: 0.5; }
                .send-btn { width: 38px; height: 38px; border-radius: 10px; border: none; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: all 0.2s; }
                .send-btn.active { background: linear-gradient(135deg, #6366f1, #4f46e5); box-shadow: 0 4px 12px rgba(99,102,241,0.4); color: white; }
                .send-btn.active:hover { transform: scale(1.06); box-shadow: 0 6px 20px rgba(99,102,241,0.5); }
                .send-btn.inactive { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.06); color: #475569; cursor: not-allowed; }
                .back-btn { display: flex; align-items: center; gap: 6px; background: none; border: 1px solid rgba(255,255,255,0.08); border-radius: 8px; padding: 6px 12px; color: #475569; font-family: 'Syne', sans-serif; font-size: 12px; font-weight: 600; letter-spacing: 0.04em; cursor: pointer; transition: all 0.15s; text-transform: uppercase; }
                .back-btn:hover { border-color: rgba(99,102,241,0.3); color: #818cf8; }
                .markdown-body p:last-child { margin-bottom: 0; }
                .markdown-body ul li { list-style: none; }
            `}</style>

            {/* ── Top Bar ── */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px', borderBottom: '1px solid rgba(255,255,255,0.06)', background: 'rgba(6,10,20,0.8)', backdropFilter: 'blur(12px)', position: 'sticky', top: 0, zIndex: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <button className="back-btn" onClick={() => navigate('/')}>
                        <ArrowLeft size={13} /> Back
                    </button>
                    <div style={{ width: '1px', height: '24px', background: 'rgba(255,255,255,0.07)' }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(99,102,241,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <FileText size={14} color="#818cf8" />
                        </div>
                        <div>
                            <div style={{ fontFamily: 'Syne, sans-serif', fontSize: '13px', fontWeight: 700, color: '#e2e8f0', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{docName}</div>
                            <div style={{ fontFamily: 'DM Mono, monospace', fontSize: '10px', color: '#64748b' }}>top-k: {topK} · threshold: {scoreThreshold}</div>
                        </div>
                    </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: isStreaming ? '#f59e0b' : '#34d399', boxShadow: `0 0 8px ${isStreaming ? '#f59e0b' : '#34d399'}`, transition: 'all 0.3s' }} />
                    <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', color: '#475569' }}>
                        {isStreaming ? 'generating...' : 'ready'}
                    </span>
                </div>
            </div>

            {/* ── Messages Area ── */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
                <div style={{ maxWidth: '760px', margin: '0 auto' }}>

                    {/* Empty state */}
                    {isEmpty && (
                        <div style={{ textAlign: 'center', paddingTop: '80px', animation: 'fadeInUp 0.5s ease-out' }}>
                            <div style={{ width: '60px', height: '60px', borderRadius: '16px', background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                                <Sparkles size={26} color="#6366f1" />
                            </div>
                            <h2 style={{ fontFamily: 'Syne, sans-serif', fontSize: '22px', fontWeight: 800, color: '#f1f5f9', margin: '0 0 8px', letterSpacing: '-0.02em' }}>
                                Ask anything about your document
                            </h2>
                            <p style={{ fontFamily: 'DM Mono, monospace', fontSize: '13px', color: '#64748b', margin: 0 }}>
                                Sourcing answers directly from <span style={{ color: '#6366f1' }}>{docName}</span>
                            </p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px', marginTop: '32px' }}>
                                {['Summarize the main points', 'What are the key findings?', 'List all recommendations', 'Explain the methodology'].map(s => (
                                    <button key={s} onClick={() => setUserQuery(s)}
                                        style={{ padding: '8px 16px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '20px', color: '#94a3b8', fontFamily: 'DM Sans, sans-serif', fontSize: '13px', cursor: 'pointer', transition: 'all 0.15s' }}
                                        onMouseEnter={e => { e.target.style.borderColor = 'rgba(99,102,241,0.35)'; e.target.style.color = '#818cf8'; }}
                                        onMouseLeave={e => { e.target.style.borderColor = 'rgba(255,255,255,0.08)'; e.target.style.color = '#94a3b8'; }}
                                    >{s}</button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Sources bar */}
                    {sourcesUsed !== null && <SourcesBar sourcesUsed={sourcesUsed} />}

                    {/* Message list */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {messages.map(msg => <MessageBubble key={msg.id} message={msg} />)}
                    </div>

                    <div ref={bottomRef} style={{ height: '1px' }} />
                </div>
            </div>

            {/* ── Error Banner ── */}
            {error && (
                <div style={{ maxWidth: '760px', width: '100%', margin: '0 auto 8px', padding: '10px 16px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#fca5a5', fontFamily: 'DM Mono, monospace', fontSize: '12px' }}>
                        <AlertTriangle size={14} /> {error}
                    </div>
                    <button onClick={() => setError(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171' }}>
                        <X size={14} />
                    </button>
                </div>
            )}

            {/* ── Input Bar ── */}
            <div style={{ padding: '16px 24px 20px', background: 'rgba(6,10,20,0.9)', backdropFilter: 'blur(12px)', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                <div style={{ maxWidth: '760px', margin: '0 auto' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '12px', padding: '12px 16px', background: 'rgba(255,255,255,0.03)', border: `1px solid ${userQuery ? 'rgba(99,102,241,0.35)' : 'rgba(255,255,255,0.08)'}`, borderRadius: '14px', transition: 'border-color 0.2s', boxShadow: userQuery ? '0 0 0 3px rgba(99,102,241,0.08)' : 'none' }}>
                        <textarea
                            ref={textareaRef}
                            className="chat-textarea"
                            rows={1}
                            value={userQuery}
                            onChange={handleTextareaChange}
                            onKeyDown={handleKeyDown}
                            placeholder="Ask a question about your document…"
                            disabled={isStreaming}
                        />
                        <button
                            className={`send-btn ${userQuery.trim() && !isStreaming ? 'active' : 'inactive'}`}
                            onClick={sendMessage}
                            disabled={!userQuery.trim() || isStreaming}
                        >
                            <Send size={16} />
                        </button>
                    </div>
                    <div style={{ textAlign: 'center', marginTop: '8px', fontFamily: 'DM Mono, monospace', fontSize: '10px', color: '#475569' }}>
                        Enter to send · Shift+Enter for new line
                    </div>
                </div>
            </div>
        </div>
    );
}