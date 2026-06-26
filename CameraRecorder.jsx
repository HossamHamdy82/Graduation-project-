import React, { useState, useRef, useCallback, useEffect } from 'react';

const MAX_RECORD_SECONDS = 3; // each sign clip is capped at 3 seconds

export default function CameraRecorder({ onRecordingComplete, language }) {
    const webcamRef = useRef(null);
    const mediaRecorderRef = useRef(null);
    const autoStopTimerRef = useRef(null);
    const elapsedTimerRef = useRef(null);

    const [capturing, setCapturing] = useState(false);
    const [recordedChunks, setRecordedChunks] = useState([]);
    const [streamActive, setStreamActive] = useState(false);
    const [countdown, setCountdown] = useState(null);
    const [elapsed, setElapsed] = useState(0);

    // ── Start webcam stream ──────────────────────────────────────────────────
    // NOTE: webcamRef is always rendered in the DOM (just hidden), so it is
    // never null when this function runs.
    const startVideo = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
            webcamRef.current.srcObject = stream;
            setStreamActive(true);
        } catch (err) {
            console.error('Error accessing webcam: ', err);
            alert(language === 'ar'
                ? 'تعذّر الوصول إلى الكاميرا. يرجى السماح بالأذونات.'
                : 'Could not access webcam. Please allow camera permissions.');
        }
    };

    const handleDataAvailable = useCallback(({ data }) => {
        if (data.size > 0) setRecordedChunks(prev => prev.concat(data));
    }, []);

    // ── Begin actual recording (called after countdown) ──────────────────────
    const beginRecording = useCallback(() => {
        setCapturing(true);
        setElapsed(0);
        setRecordedChunks([]);

        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
            ? 'video/webm;codecs=vp9'
            : 'video/webm';

        mediaRecorderRef.current = new MediaRecorder(webcamRef.current.srcObject, { mimeType });
        mediaRecorderRef.current.addEventListener('dataavailable', handleDataAvailable);
        mediaRecorderRef.current.start(100);

        elapsedTimerRef.current = setInterval(() => setElapsed(s => s + 1), 1000);
        autoStopTimerRef.current = setTimeout(() => stopCapture(), MAX_RECORD_SECONDS * 1000);
    }, [handleDataAvailable]);

    // ── 3-2-1 countdown then record ──────────────────────────────────────────
    const startCapture = useCallback(() => {
        let count = 3;
        setCountdown(count);
        const tick = setInterval(() => {
            count -= 1;
            if (count === 0) {
                clearInterval(tick);
                setCountdown(null);
                beginRecording();
            } else {
                setCountdown(count);
            }
        }, 1000);
    }, [beginRecording]);

    // ── Stop recording ───────────────────────────────────────────────────────
    const stopCapture = useCallback(() => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
            mediaRecorderRef.current.stop();
        }
        clearTimeout(autoStopTimerRef.current);
        clearInterval(elapsedTimerRef.current);
        setCapturing(false);
        setElapsed(0);
    }, []);

    // ── Submit blob when chunks are finalised ────────────────────────────────
    useEffect(() => {
        if (!capturing && recordedChunks.length > 0) {
            const blob = new Blob(recordedChunks, { type: 'video/webm' });
            onRecordingComplete(blob);
            setRecordedChunks([]);
        }
    }, [capturing, recordedChunks, onRecordingComplete]);

    // ── Cleanup on unmount ───────────────────────────────────────────────────
    useEffect(() => {
        return () => {
            clearTimeout(autoStopTimerRef.current);
            clearInterval(elapsedTimerRef.current);
        };
    }, []);

    const isAr = language === 'ar';

    return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', marginTop: '1rem' }}>

            {/* ── Video element is ALWAYS in the DOM so webcamRef is never null ── */}
            <div style={{
                position: 'relative',
                width: '100%',
                maxWidth: '500px',
                display: streamActive ? 'block' : 'none',   // hide, not unmount
            }}>
                <video
                    ref={webcamRef}
                    autoPlay
                    playsInline
                    muted
                    style={{
                        width: '100%',
                        borderRadius: '12px',
                        background: '#000',
                        border: capturing ? '3px solid #e74c3c' : '2px solid #ccc',
                        display: 'block',
                    }}
                />

                {/* Countdown overlay */}
                {countdown !== null && (
                    <div style={{
                        position: 'absolute', inset: 0,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: 'rgba(0,0,0,0.55)', borderRadius: '12px',
                    }}>
                        <span style={{
                            color: '#fff', fontSize: '5rem', fontWeight: '900',
                            textShadow: '0 2px 12px rgba(0,0,0,0.8)',
                            animation: 'pulse 0.9s ease-in-out infinite',
                        }}>
                            {countdown}
                        </span>
                    </div>
                )}

                {/* REC badge */}
                {capturing && (
                    <div style={{
                        position: 'absolute', top: '10px', left: '12px',
                        display: 'flex', alignItems: 'center', gap: '6px',
                        background: 'rgba(231,76,60,0.85)', borderRadius: '6px',
                        padding: '4px 10px', color: '#fff', fontWeight: '700', fontSize: '0.85rem',
                    }}>
                        <span style={{
                            display: 'inline-block', width: '10px', height: '10px',
                            borderRadius: '50%', background: '#fff',
                            animation: 'blink 1s step-start infinite',
                        }} />
                        REC &nbsp;{elapsed}s / {MAX_RECORD_SECONDS}s
                    </div>
                )}

                {/* Progress bar */}
                {capturing && (
                    <div style={{
                        position: 'absolute', bottom: 0, left: 0, right: 0,
                        height: '5px', background: 'rgba(255,255,255,0.25)', borderRadius: '0 0 12px 12px',
                    }}>
                        <div style={{
                            height: '100%', background: '#e74c3c', borderRadius: '0 0 0 12px',
                            width: `${(elapsed / MAX_RECORD_SECONDS) * 100}%`,
                            transition: 'width 1s linear',
                        }} />
                    </div>
                )}
            </div>

            {/* ── Enable Camera button (before stream) ─── */}
            {!streamActive && (
                <button className="primary-btn" onClick={startVideo}>
                    {isAr ? 'تشغيل الكاميرا' : 'Enable Camera'}
                </button>
            )}

            {/* ── Recording controls (after stream starts) ── */}
            {streamActive && (
                <>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        {capturing ? (
                            <button className="primary-btn" onClick={stopCapture}
                                style={{ background: '#e74c3c' }}>
                                {isAr ? 'إيقاف التسجيل' : 'Stop Early'}
                            </button>
                        ) : countdown !== null ? (
                            <button className="primary-btn" disabled
                                style={{ background: '#f39c12', cursor: 'not-allowed' }}>
                                {isAr ? `ابدأ بعد ${countdown}...` : `Starting in ${countdown}...`}
                            </button>
                        ) : (
                            <button className="primary-btn" onClick={startCapture}
                                style={{ background: '#2ecc71' }}>
                                {isAr ? 'تسجيل إشارة (3 ثوان)' : 'Record a Sign (3s)'}
                            </button>
                        )}
                    </div>

                    <p style={{ color: '#6c757d', fontSize: '0.85rem', margin: 0 }}>
                        {isAr
                            ? `سيتوقف التسجيل تلقائيًا بعد ${MAX_RECORD_SECONDS} ثوان`
                            : `Recording auto-stops after ${MAX_RECORD_SECONDS} seconds`}
                    </p>
                </>
            )}

            {/* Keyframe animations */}
            <style>{`
                @keyframes pulse {
                    0%, 100% { transform: scale(1); opacity: 1; }
                    50% { transform: scale(1.15); opacity: 0.85; }
                }
                @keyframes blink {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0; }
                }
            `}</style>
        </div>
    );
}
