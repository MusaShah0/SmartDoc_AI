import React, { useState, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import {
    UploadCloud,
    FileText,
    CheckCircle,
    AlertCircle,
    X,
    RefreshCw,
    ArrowUpCircle,
    Sparkles
} from 'lucide-react';
import ChatOptions from './ChatOptions';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_TYPES = ['application/pdf'];

export default function UploadDashboard() {
    const [files, setFiles] = useState([]);
    const [isDragging, setIsDragging] = useState(false);
    const [isAuthorized, setIsAuthorized] = useState(false);
    const [isStartingChat, setIsStartingChat] = useState(false);

    const fileInputRef = useRef(null);
    const navigate = useNavigate();

    const handleDragEnter = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); };
    const handleDragLeave = (e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); };
    const handleDragOver = (e) => { e.preventDefault(); e.stopPropagation(); };

    const validateFile = (file) => {
        if (!ALLOWED_TYPES.includes(file.type)) return 'Invalid file type. Only PDF is supported.';
        if (file.size > MAX_FILE_SIZE) return 'File exceeds maximum size of 10MB.';
        return null;
    };

    const processFiles = (newFiles) => {
        const newFileStateArray = Array.from(newFiles).map(file => {
            const error = validateFile(file);
            return {
                id: Math.random().toString(36).substring(7) + Date.now(),
                file, name: file.name, size: file.size, type: file.type,
                status: error ? 'invalid' : 'queued',
                uploadProgress: 0, errorMessage: error
            };
        });
        setFiles(prev => [...prev, ...newFileStateArray]);
    };

    const handleDrop = (e) => {
        e.preventDefault(); e.stopPropagation(); setIsDragging(false);
        if (e.dataTransfer.files?.length > 0) processFiles(e.dataTransfer.files);
    };

    const handleFileInput = (e) => {
        if (e.target.files?.length > 0) processFiles(e.target.files);
    };

    const uploadFileWithAxios = async (fileObj) => {
        const formData = new FormData();
        formData.append('file', fileObj.file);

        try {
            const response = await axios.post('http://localhost:9000/api/upload', formData, {
                onUploadProgress: (progressEvent) => {
                    const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                    setFiles(prev => prev.map(f => {
                        if (f.id === fileObj.id) {
                            return percentCompleted === 100
                                ? { ...f, uploadProgress: 100, status: 'processing' }
                                : { ...f, uploadProgress: percentCompleted, status: 'uploading' };
                        }
                        return f;
                    }));
                }
            });
            return response.data;
        } catch (error) {
            const errorMessage = error.response?.data?.error || error.response?.data?.details || error.message || 'Upload failed';
            throw new Error(errorMessage);
        }
    };

    const handleUploadFiles = async () => {
        const filesToUpload = files.filter(f => f.status === 'queued' || f.status === 'failed');
        for (const fileObj of filesToUpload) {
            setFiles(prev => prev.map(f => f.id === fileObj.id ? { ...f, status: 'uploading', uploadProgress: 0, errorMessage: null } : f));
            try {
                await uploadFileWithAxios(fileObj);
                setFiles(prev => prev.map(f => f.id === fileObj.id ? { ...f, status: 'complete', errorMessage: null } : f));
            } catch (error) {
                setFiles(prev => prev.map(f => f.id === fileObj.id ? { ...f, status: 'failed', errorMessage: error.message } : f));
            }
        }
    };

    const handleStartChat = (options) => {
        navigate(`/chat?file=${encodeURIComponent(options.docName)}&topK=${options.topK}&score=${options.scoreThreshold}`);
    };

    const removeFile = (id) => setFiles(prev => prev.filter(f => f.id !== id));

    const formatBytes = (bytes) => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024; const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const statusConfig = {
        invalid: { color: '#ef4444', bg: 'rgba(239,68,68,0.1)', border: 'rgba(239,68,68,0.25)', label: 'Invalid', icon: <AlertCircle size={11} /> },
        queued: { color: '#94a3b8', bg: 'rgba(148,163,184,0.1)', border: 'rgba(148,163,184,0.2)', label: 'Ready', icon: null },
        uploading: { color: '#60a5fa', bg: 'rgba(96,165,250,0.1)', border: 'rgba(96,165,250,0.25)', label: null, icon: <ArrowUpCircle size={11} /> },
        processing: { color: '#a78bfa', bg: 'rgba(167,139,250,0.1)', border: 'rgba(167,139,250,0.25)', label: 'Processing RAG', icon: <RefreshCw size={11} style={{ animation: 'spin 1s linear infinite' }} /> },
        complete: { color: '#34d399', bg: 'rgba(52,211,153,0.1)', border: 'rgba(52,211,153,0.25)', label: 'Indexed', icon: <CheckCircle size={11} /> },
        failed: { color: '#f87171', bg: 'rgba(248,113,113,0.1)', border: 'rgba(248,113,113,0.25)', label: 'Failed', icon: <AlertCircle size={11} /> },
    };

    const getStatusBadge = (fileObj) => {
        const cfg = statusConfig[fileObj.status];
        if (!cfg) return null;
        const label = fileObj.status === 'uploading' ? `${fileObj.uploadProgress}%` : cfg.label;
        return (
            <span style={{
                display: 'inline-flex', alignItems: 'center', gap: '4px',
                fontSize: '10px', fontFamily: 'DM Mono, monospace', fontWeight: 500,
                color: cfg.color, background: cfg.bg, border: `1px solid ${cfg.border}`,
                padding: '3px 8px', borderRadius: '20px', letterSpacing: '0.03em',
                textTransform: 'uppercase',
            }}>
                {cfg.icon} {label}
            </span>
        );
    };

    const hasQueuedFiles = files.some(f => f.status === 'queued' || f.status === 'failed');

    return (
        <div style={{
            minHeight: '100vh',
            width: '100%',
            background: '#060a14',
            backgroundImage: 'radial-gradient(ellipse 80% 50% at 50% -20%, rgba(99,102,241,0.12), transparent)',
            fontFamily: 'Syne, sans-serif',
            padding: '32px 16px',
        }}>
            <style>{`
                @import url('https://fonts.googleapis.com/css2?family=DM+Mono:ital,wght@0,400;0,500;1,400&family=Syne:wght@400;500;600;700;800&display=swap');
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
                @keyframes fadeIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
                @keyframes pulseGlow { 0%, 100% { box-shadow: 0 0 0 0 rgba(99,102,241,0); } 50% { box-shadow: 0 0 0 4px rgba(99,102,241,0.15); } }
                * { box-sizing: border-box; }
                ::-webkit-scrollbar { width: 4px; }
                ::-webkit-scrollbar-track { background: transparent; }
                ::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 4px; }
                .file-card { animation: fadeIn 0.2s ease-out; }
                .remove-btn {
                    background: none; border: none; cursor: pointer; padding: 5px;
                    border-radius: 6px; color: #475569; transition: all 0.15s;
                    display: flex; align-items: center;
                }
                .remove-btn:hover { background: rgba(239,68,68,0.1); color: #f87171; }
                .upload-btn {
                    display: flex; align-items: center; gap: 8px;
                    padding: 10px 22px; border-radius: 10px; border: none;
                    font-family: 'Syne', sans-serif; font-size: 13px; font-weight: 700;
                    letter-spacing: 0.05em; text-transform: uppercase;
                    cursor: pointer; transition: all 0.2s;
                }
                .upload-btn.active {
                    background: linear-gradient(135deg, #6366f1, #4f46e5);
                    color: white;
                    box-shadow: 0 4px 16px rgba(99,102,241,0.4);
                }
                .upload-btn.active:hover {
                    transform: translateY(-1px);
                    box-shadow: 0 6px 24px rgba(99,102,241,0.5);
                }
                .upload-btn.disabled {
                    background: rgba(255,255,255,0.05);
                    color: #334155;
                    cursor: not-allowed;
                    border: 1px solid rgba(255,255,255,0.05);
                }
            `}</style>

            <div style={{ maxWidth: '960px', margin: '0 auto' }}>

                {/* Header */}
                <div style={{ marginBottom: '36px', animation: 'fadeIn 0.4s ease-out' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                        <Sparkles size={18} color="#6366f1" />
                        <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', color: '#6366f1', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 500 }}>
                            RAG Document Engine
                        </span>
                    </div>
                    <h1 style={{ margin: 0, fontSize: 'clamp(28px, 5vw, 44px)', fontWeight: 800, color: '#f1f5f9', letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                        SmartDoc<span style={{ color: '#6366f1' }}>·</span>AI
                    </h1>
                    <p style={{ margin: '10px 0 0', fontSize: '15px', color: '#475569', fontWeight: 400, fontFamily: 'DM Mono, monospace', fontStyle: 'italic' }}>
                        Upload PDFs → Index → Chat with your documents
                    </p>
                </div>

                {/* Main Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: '20px', alignItems: 'start' }}>

                    {/* Dropzone */}
                    <div
                        style={{
                            height: '260px',
                            display: 'flex', flexDirection: 'column',
                            alignItems: 'center', justifyContent: 'center',
                            border: `2px dashed ${isDragging ? '#6366f1' : 'rgba(255,255,255,0.08)'}`,
                            borderRadius: '16px',
                            background: isDragging
                                ? 'rgba(99,102,241,0.06)'
                                : 'rgba(255,255,255,0.02)',
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            animation: isDragging ? 'pulseGlow 1.5s infinite' : 'none',
                            transform: isDragging ? 'scale(1.02)' : 'scale(1)',
                        }}
                        onDragEnter={handleDragEnter}
                        onDragLeave={handleDragLeave}
                        onDragOver={handleDragOver}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <div style={{
                            width: '52px', height: '52px', borderRadius: '14px',
                            background: isDragging ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.04)',
                            border: `1px solid ${isDragging ? 'rgba(99,102,241,0.4)' : 'rgba(255,255,255,0.07)'}`,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            marginBottom: '16px', transition: 'all 0.2s'
                        }}>
                            <UploadCloud size={22} color={isDragging ? '#818cf8' : '#475569'} />
                        </div>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: 600, color: isDragging ? '#818cf8' : '#94a3b8', textAlign: 'center', lineHeight: 1.5 }}>
                            Drop files here
                        </p>
                        <p style={{ margin: '4px 0 0', fontFamily: 'DM Mono, monospace', fontSize: '11px', color: '#475569', textAlign: 'center' }}>
                            or click to browse
                        </p>
                        <div style={{
                            marginTop: '20px', padding: '5px 12px',
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.06)',
                            borderRadius: '20px',
                            fontFamily: 'DM Mono, monospace', fontSize: '10px', color: '#475569',
                            letterSpacing: '0.06em', textTransform: 'uppercase'
                        }}>
                            PDF · Max 10MB
                        </div>
                        <input type="file" style={{ display: 'none' }} ref={fileInputRef} onChange={handleFileInput} accept="application/pdf" multiple />
                    </div>

                    {/* Files Panel */}
                    <div style={{
                        background: 'rgba(255,255,255,0.02)',
                        border: '1px solid rgba(255,255,255,0.07)',
                        borderRadius: '16px',
                        overflow: 'hidden',
                    }}>
                        {/* Panel Header */}
                        <div style={{
                            padding: '16px 20px',
                            borderBottom: '1px solid rgba(255,255,255,0.06)',
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            background: 'rgba(255,255,255,0.01)'
                        }}>
                            <span style={{ fontSize: '13px', fontWeight: 700, color: '#94a3b8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                                Document Queue
                            </span>
                            <span style={{
                                fontFamily: 'DM Mono, monospace', fontSize: '11px', fontWeight: 500,
                                color: files.length > 0 ? '#6366f1' : '#334155',
                                background: files.length > 0 ? 'rgba(99,102,241,0.1)' : 'rgba(255,255,255,0.03)',
                                border: `1px solid ${files.length > 0 ? 'rgba(99,102,241,0.25)' : 'rgba(255,255,255,0.05)'}`,
                                padding: '3px 10px', borderRadius: '20px',
                                transition: 'all 0.2s'
                            }}>
                                {files.length} {files.length === 1 ? 'file' : 'files'}
                            </span>
                        </div>

                        {/* Files List */}
                        <div style={{ maxHeight: '55vh', overflowY: 'auto', padding: '12px' }}>
                            {files.length === 0 ? (
                                <div style={{ padding: '48px 20px', textAlign: 'center' }}>
                                    <FileText size={36} color="#475569" style={{ marginBottom: '12px' }} />
                                    <p style={{ margin: 0, fontFamily: 'DM Mono, monospace', fontSize: '12px', color: '#64748b' }}>
                                        No documents queued
                                    </p>
                                </div>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    {files.map((fileObj) => {
                                        const isError = fileObj.status === 'invalid' || fileObj.status === 'failed';
                                        return (
                                            <div key={fileObj.id} className="file-card" style={{
                                                padding: '14px 16px',
                                                borderRadius: '10px',
                                                border: `1px solid ${isError ? 'rgba(239,68,68,0.2)' : 'rgba(255,255,255,0.07)'}`,
                                                background: isError ? 'rgba(239,68,68,0.04)' : 'rgba(255,255,255,0.02)',
                                                transition: 'border-color 0.2s',
                                            }}>
                                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                                                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1, minWidth: 0 }}>
                                                        {/* Icon */}
                                                        <div style={{
                                                            width: '36px', height: '36px', borderRadius: '8px',
                                                            background: isError ? 'rgba(239,68,68,0.1)' : 'rgba(99,102,241,0.1)',
                                                            border: `1px solid ${isError ? 'rgba(239,68,68,0.2)' : 'rgba(99,102,241,0.2)'}`,
                                                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                                                            flexShrink: 0,
                                                        }}>
                                                            <FileText size={16} color={isError ? '#f87171' : '#818cf8'} />
                                                        </div>

                                                        {/* File Info */}
                                                        <div style={{ minWidth: 0, flex: 1 }}>
                                                            <p style={{
                                                                margin: 0, fontSize: '13px', fontWeight: 600, color: '#e2e8f0',
                                                                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                                                                lineHeight: 1.4
                                                            }}>
                                                                {fileObj.name}
                                                            </p>
                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '5px' }}>
                                                                <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', color: '#475569' }}>
                                                                    {formatBytes(fileObj.size)}
                                                                </span>
                                                                <span style={{ color: '#475569', fontSize: '10px' }}>—</span>
                                                                {getStatusBadge(fileObj)}
                                                            </div>

                                                            {/* Progress Bar */}
                                                            {(fileObj.status === 'uploading' || fileObj.status === 'processing') && (
                                                                <div style={{
                                                                    width: '100%', height: '2px', borderRadius: '2px',
                                                                    background: 'rgba(255,255,255,0.06)', marginTop: '10px', overflow: 'hidden'
                                                                }}>
                                                                    <div style={{
                                                                        height: '100%', borderRadius: '2px',
                                                                        background: fileObj.status === 'processing'
                                                                            ? 'linear-gradient(90deg, #6366f1, #a78bfa)'
                                                                            : '#60a5fa',
                                                                        width: fileObj.status === 'processing' ? '100%' : `${fileObj.uploadProgress}%`,
                                                                        animation: fileObj.status === 'processing' ? 'pulseGlow 1.5s infinite' : 'none',
                                                                        transition: 'width 0.3s',
                                                                    }} />
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <button className="remove-btn" onClick={(e) => { e.stopPropagation(); removeFile(fileObj.id); }}>
                                                        <X size={14} />
                                                    </button>
                                                </div>

                                                {/* Error Message */}
                                                {fileObj.errorMessage && (
                                                    <div style={{
                                                        marginTop: '10px', padding: '8px 12px',
                                                        background: 'rgba(239,68,68,0.08)',
                                                        border: '1px solid rgba(239,68,68,0.15)',
                                                        borderRadius: '7px',
                                                        display: 'flex', alignItems: 'flex-start', gap: '8px'
                                                    }}>
                                                        <AlertCircle size={13} color="#f87171" style={{ flexShrink: 0, marginTop: '1px' }} />
                                                        <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', color: '#fca5a5', lineHeight: 1.5 }}>
                                                            {fileObj.errorMessage}
                                                        </span>
                                                    </div>
                                                )}

                                                {fileObj.status === 'complete' && (
                                                    <ChatOptions
                                                        docName={fileObj.name}
                                                        onStartChat={handleStartChat}
                                                        isLoading={isStartingChat}
                                                    />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        {files.length > 0 && (
                            <div style={{
                                padding: '14px 16px',
                                borderTop: '1px solid rgba(255,255,255,0.06)',
                                background: 'rgba(255,255,255,0.01)',
                                display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '12px'
                            }}>
                                {/* Stats */}
                                <span style={{ fontFamily: 'DM Mono, monospace', fontSize: '11px', color: '#64748b', marginRight: 'auto' }}>
                                    {files.filter(f => f.status === 'complete').length} indexed
                                    {' · '}
                                    {files.filter(f => f.status === 'queued').length} ready
                                </span>
                                <button
                                    className={`upload-btn ${hasQueuedFiles ? 'active' : 'disabled'}`}
                                    onClick={handleUploadFiles}
                                    disabled={!hasQueuedFiles}
                                >
                                    <UploadCloud size={14} />
                                    Submit Documents
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}