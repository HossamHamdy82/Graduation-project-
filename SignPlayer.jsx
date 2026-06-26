import { useCallback, useEffect, useRef, useState } from "react";
import "../styles/SignPlayer.css";

/**
 * SignPlayer — Sentence-Level Sign Language Video Player
 *
 * Accepts `signSequence` (array of SignToken objects) and renders
 * them sequentially with a progress bar, token labels, and type badges.
 */
export default function SignPlayer({ signSequence = [], stats = null }) {
  const videoRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  // Filter to only playable tokens (those with a videoUrl)
  const playableTokens = signSequence.filter((t) => t.videoUrl !== null);

  // Reset when a new sequence arrives
  useEffect(() => {
    setIndex(0);
    setIsPlaying(true);
  }, [signSequence]);

  // Sync src whenever index changes
  useEffect(() => {
    const video = videoRef.current;
    if (!video || playableTokens.length === 0) return;
    video.src = playableTokens[index].videoUrl;
    if (isPlaying) video.play().catch(() => { });
  }, [index, playableTokens, isPlaying]);

  const handleEnded = useCallback(() => {
    if (index < playableTokens.length - 1) {
      setIndex((i) => i + 1);
    } else {
      setIsPlaying(false);
    }
  }, [index, playableTokens.length]);

  const handlePrev = () => setIndex((i) => Math.max(0, i - 1));
  const handleNext = () => setIndex((i) => Math.min(playableTokens.length - 1, i + 1));
  const handleReplay = () => {
    setIndex(0);
    setIsPlaying(true);
  };

  if (!signSequence || signSequence.length === 0) return null;

  const current = playableTokens[index];
  const progressPercent =
    playableTokens.length > 0
      ? Math.round(((index + 1) / playableTokens.length) * 100)
      : 0;

  // All non-playable fingerspelled tokens
  const fingerspelledTokens = signSequence.filter((t) => t.type === "fingerspell");

  return (
    <div className="sign-player">
      {/* ─── Stats bar ───────────────────────────────────────────── */}
      {stats && (
        <div className="player-stats">
          <span className="stat found">✅ {stats.found} signed</span>
          <span className="stat fingerspell">✍️ {stats.fingerspelled} fingerspelled</span>
          <span className="stat coverage">📊 {stats.coveragePercent}% coverage</span>
        </div>
      )}

      {/* ─── Token strip ─────────────────────────────────────────── */}
      <div className="token-strip">
        {signSequence.map((token, i) => {
          const playableIdx = playableTokens.indexOf(token);
          const isActive = playableIdx === index && token.videoUrl;
          return (
            <span
              key={i}
              className={[
                "token-chip",
                `token-${token.type}`,
                isActive ? "token-active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              title={token.type}
            >
              {token.displayLabel}
            </span>
          );
        })}
      </div>

      {/* ─── Progress bar ────────────────────────────────────────── */}
      <div className="progress-bar-container">
        <div className="progress-bar" style={{ width: `${progressPercent}%` }} />
      </div>
      <p className="progress-label">
        Sign {index + 1} of {playableTokens.length}
        {current && <> — <strong>{current.displayLabel}</strong></>}
      </p>

      {/* ─── Video & Caption ─────────────────────────────────────── */}
      <div className="video-container">
        {playableTokens.length > 0 ? (
          <video
            ref={videoRef}
            className="sign-video"
            autoPlay
            muted
            onEnded={handleEnded}
          />
        ) : (
          <div className="no-video-msg">No sign videos found for this sentence.</div>
        )}

        {current && playableTokens.length > 0 && (
          <div className="current-sign-caption">
            {current.displayLabel}
          </div>
        )}
      </div>

      {/* ─── Controls ────────────────────────────────────────────── */}
      <div className="player-controls">
        <button onClick={handlePrev} disabled={index === 0} className="ctrl-btn">
          ◀ Prev
        </button>
        <button onClick={handleReplay} className="ctrl-btn replay-btn">
          ↺ Replay
        </button>
        <button
          onClick={handleNext}
          disabled={index >= playableTokens.length - 1}
          className="ctrl-btn"
        >
          Next ▶
        </button>
      </div>

      {/* ─── Fingerspell notice ──────────────────────────────────── */}
      {fingerspelledTokens.length > 0 && (
        <div className="fingerspell-notice">
          <span>✍️ Fingerspell these words:</span>
          {fingerspelledTokens.map((t, i) => (
            <span key={i} className="fingerspell-word">
              {t.displayLabel}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
