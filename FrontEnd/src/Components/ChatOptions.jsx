import React, { useState } from 'react';
import { Settings, MessageSquare, Loader2, SlidersHorizontal, Target } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function ChatOptions({ docName, onStartChat, isLoading }) {
    const [topK, setTopK] = useState(3);
    const [scoreThreshold, setScoreThreshold] = useState(50);
    const navigate = useNavigate();

    const handleStart = () => {
        const filename = encodeURIComponent(docName);
        navigate(`/chat?file=${filename}&topK=${topK}&score=${scoreThreshold}`);

        // Also call parent handler if provided
        if (onStartChat) {
            onStartChat({ topK, scoreThreshold, docName });
        }
    };

    return (
        <div style={{
            marginTop: '16px',
            padding: '20px',
            background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            borderRadius: '12px',
            width: '100%',
            boxShadow: '0 4px 24px rgba(99, 102, 241, 0.08), inset 0 1px 0 rgba(255,255,255,0.05)',
            animation: 'slideDown 0.25s ease-out',
        }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Syne:wght@500;600;700&display=swap');
                @keyframes slideDown {
                    from { opacity: 0; transform: translateY(-8px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .chat-input {
                    width: 100%;
                    padding: 8px 12px;
                    font-size: 13px;
                    font-family: 'DM Mono', monospace;
                    background: rgba(255,255,255,0.04);
                    border: 1px solid rgba(255,255,255,0.1);
                    border-radius: 8px;
                    color: #e2e8f0;
                    outline: none;
                    transition: border-color 0.2s, background 0.2s;
                    box-sizing: border-box;
                }
                .chat-input:focus {
                    border-color: rgba(99, 102, 241, 0.6);
                    background: rgba(99, 102, 241, 0.06);
                }
                .chat-input::-webkit-inner-spin-button,
                .chat-input::-webkit-outer-spin-button { opacity: 0.4; filter: invert(1); }
                .start-btn {
                    width: 100%;
                    display: flex; align-items: center; justify-content: center; gap: 8px;
                    padding: 10px 20px;
                    background: linear-gradient(135deg, #6366f1, #4f46e5);
                    border: none; border-radius: 8px;
                    color: white;
                    font-family: 'Syne', sans-serif;
                    font-size: 13px; font-weight: 600;
                    letter-spacing: 0.04em; text-transform: uppercase;
                    cursor: pointer;
                    transition: transform 0.15s, box-shadow 0.15s, opacity 0.15s;
                    box-shadow: 0 2px 12px rgba(99, 102, 241, 0.35);
                }
                .start-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 4px 20px rgba(99, 102, 241, 0.5); }
                .start-btn:active:not(:disabled) { transform: translateY(0); }
                .start-btn:disabled { opacity: 0.6; cursor: not-allowed; }
                .param-label {
                    display: flex; align-items: center; gap: 6px;
                    font-family: 'Syne', sans-serif;
                    font-size: 11px; font-weight: 600;
                    letter-spacing: 0.08em; text-transform: uppercase;
                    color: #94a3b8; margin-bottom: 6px;
                }
                .param-label svg { color: #6366f1; }
            `}</style>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                <div style={{
                    width: '28px', height: '28px',
                    background: 'rgba(99, 102, 241, 0.15)', borderRadius: '7px',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: '1px solid rgba(99, 102, 241, 0.25)'
                }}>
                    <Settings size={14} color="#818cf8" />
                </div>
                <div>
                    <div style={{ fontFamily: 'Syne, sans-serif', fontSize: '12px', fontWeight: 700, color: '#e2e8f0', letterSpacing: '0.02em' }}>
                        Chat Configuration
                    </div>
                    <div style={{ fontFamily: 'DM Mono, monospace', fontSize: '10px', color: '#64748b', marginTop: '1px' }}>
                        {docName}
                    </div>
                </div>
            </div>

            <div style={{ height: '1px', background: 'rgba(255,255,255,0.06)', marginBottom: '16px' }} />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div>
                    <div className="param-label"><SlidersHorizontal size={11} /> Top-K Chunks</div>
                    <input className="chat-input" type="number" min="1" max="10" value={topK} onChange={(e) => setTopK(Number(e.target.value))} />
                </div>
                <div>
                    <div className="param-label"><Target size={11} /> Score Threshold</div>
                    <input className="chat-input" type="number" step="5" min="10" max="95" value={scoreThreshold} onChange={(e) => setScoreThreshold(Number(e.target.value))} />
                </div>
            </div>

            <button className="start-btn" onClick={handleStart} disabled={isLoading}>
                {isLoading
                    ? <><Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> Initializing...</>
                    : <><MessageSquare size={14} /> Start Chat Session</>
                }
            </button>
        </div>
    );
}