import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getHistory, clearHistory, deleteHistoryEntry } from "../services/historyApi";
import ConfirmModal from "./ConfirmModal";
import "../styles/History.css";

export default function History({ onBack }) {
  const navigate = useNavigate();

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modals & actions
  const [clearing, setClearing] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [showClearModal, setShowClearModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [langFilter, setLangFilter] = useState("all"); // "all", "en", "ar"

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const data = await getHistory();
      setHistory(data);
      setLoading(false);
    } catch (err) {
      setError(err.message || "Failed to load history");
      setLoading(false);
    }
  };

  const handleClearHistory = async () => {
    setClearing(true);
    setShowClearModal(false);
    try {
      await clearHistory();
      setHistory([]);
    } catch (err) {
      setError("Failed to clear history");
    } finally {
      setClearing(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (!deletingId) return;
    const targetId = deletingId;
    setDeletingId(null);
    setShowDeleteModal(false);

    try {
      await deleteHistoryEntry(targetId);
      setHistory((prev) => prev.filter((entry) => entry.id !== targetId));
    } catch (err) {
      setError(err.message || "Failed to delete history entry");
    }
  };

  const handleReplay = (entry) => {
    // Navigate to /translate preloaded with the translated assets and text
    navigate(`/translate?lang=${entry.language}&type=text`, {
      state: {
        replayVideos: entry.result.assets || [],
        replayText: entry.inputText || "",
        replayNormalized: entry.result.normalizedText || "",
      },
    });
  };

  // Filter & Search logic
  const filteredHistory = history.filter((entry) => {
    const matchesSearch = (entry.inputText || "")
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    const matchesLang = langFilter === "all" || entry.language === langFilter;
    return matchesSearch && matchesLang;
  });

  if (loading) {
    return (
      <div className="history-container">
        <div className="history-card">
          <p className="loading">Loading history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="history-container">
      <div className="history-card">
        <div className="history-header">
          <h1>Translation History</h1>
          <div className="header-actions">
            {history.length > 0 && (
              <button
                className="clear-btn"
                onClick={() => setShowClearModal(true)}
                disabled={clearing}
              >
                {clearing ? "Clearing..." : "Clear All"}
              </button>
            )}
            <button className="back-btn" onClick={onBack}>
              ← Back
            </button>
          </div>
        </div>

        {error && <div className="error-message">{error}</div>}

        {/* Search & Filter Controls */}
        {history.length > 0 && (
          <div className="history-controls" style={{ display: "flex", gap: "1rem", marginBottom: "1.5rem", flexWrap: "wrap" }}>
            <input
              type="text"
              placeholder="Search past translations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                flex: "1",
                padding: "0.6rem 1rem",
                borderRadius: "8px",
                border: "1px solid #ccc",
                fontSize: "0.95rem",
              }}
            />
            <div className="filter-buttons" style={{ display: "flex", gap: "0.5rem" }}>
              <button
                className={`filter-btn ${langFilter === "all" ? "active" : ""}`}
                onClick={() => setLangFilter("all")}
                style={{
                  background: langFilter === "all" ? "#6c63ff" : "#f5f5f5",
                  color: langFilter === "all" ? "#fff" : "#444",
                  border: "none",
                  padding: "0.5rem 1rem",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
              >
                All
              </button>
              <button
                className={`filter-btn ${langFilter === "en" ? "active" : ""}`}
                onClick={() => setLangFilter("en")}
                style={{
                  background: langFilter === "en" ? "#6c63ff" : "#f5f5f5",
                  color: langFilter === "en" ? "#fff" : "#444",
                  border: "none",
                  padding: "0.5rem 1rem",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
              >
                🇺🇸 English
              </button>
              <button
                className={`filter-btn ${langFilter === "ar" ? "active" : ""}`}
                onClick={() => setLangFilter("ar")}
                style={{
                  background: langFilter === "ar" ? "#6c63ff" : "#f5f5f5",
                  color: langFilter === "ar" ? "#fff" : "#444",
                  border: "none",
                  padding: "0.5rem 1rem",
                  borderRadius: "6px",
                  cursor: "pointer",
                }}
              >
                🇸🇦 العربية
              </button>
            </div>
          </div>
        )}

        {filteredHistory.length === 0 ? (
          <div className="empty-state">
            <p>{history.length === 0 ? "No translation history yet" : "No matching translations found"}</p>
            <p className="empty-subtitle">Your translations will appear here</p>
          </div>
        ) : (
          <div className="history-list">
            {filteredHistory.map((entry) => (
              <div key={entry.id} className="history-item">
                <div className="history-item-header">
                  <span className="language-badge">
                    {entry.language === "en" ? "🇺🇸 English" : "🇸🇦 Arabic"}
                  </span>
                  <span className="timestamp">
                    {new Date(entry.createdAt).toLocaleString()}
                  </span>
                </div>

                <div className="history-item-content">
                  <div className="input-text">
                    <strong>Input:</strong>
                    <p dir={entry.language === "ar" ? "rtl" : "ltr"}>
                      {entry.inputText}
                    </p>
                  </div>

                  {entry.result && (
                    <div className="translation-result">
                      <div className="result-stats">
                        <span className="stat">
                          <strong>Matched:</strong> {entry.result.assets?.length || 0} signs
                        </span>
                        {entry.result.unknown && entry.result.unknown.length > 0 && (
                          <span className="stat unknown">
                            <strong>Unknown:</strong> {entry.result.unknown.length} words
                          </span>
                        )}
                      </div>

                      {entry.result.unknown && entry.result.unknown.length > 0 && (
                        <div className="unknown-words">
                          <strong>Unknown words:</strong>{" "}
                          {entry.result.unknown.join(", ")}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Replay & Delete Actions */}
                  <div className="item-actions" style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem", marginTop: "1rem" }}>
                    {entry.result?.assets?.length > 0 && (
                      <button
                        className="replay-btn"
                        onClick={() => handleReplay(entry)}
                        style={{
                          background: "#eef2ff",
                          color: "#4f46e5",
                          border: "1px solid #c7d2fe",
                          padding: "0.4rem 0.8rem",
                          borderRadius: "6px",
                          fontSize: "0.85rem",
                          fontWeight: "500",
                          cursor: "pointer",
                        }}
                      >
                        ▶ Replay Sign Language
                      </button>
                    )}
                    <button
                      className="delete-item-btn"
                      onClick={() => {
                        setDeletingId(entry.id);
                        setShowDeleteModal(true);
                      }}
                      style={{
                        background: "#fff5f5",
                        color: "#e53e3e",
                        border: "1px solid #fed7d7",
                        padding: "0.4rem 0.8rem",
                        borderRadius: "6px",
                        fontSize: "0.85rem",
                        fontWeight: "500",
                        cursor: "pointer",
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {history.length >= 50 && (
          <p style={{ textAlign: 'center', color: '#888', fontSize: '0.85rem', marginTop: '1rem' }}>
            Showing the 50 most recent translations.
          </p>
        )}
      </div>

      {/* Clear All Confirmation Modal */}
      <ConfirmModal
        isOpen={showClearModal}
        title="Clear All History"
        message="Are you sure you want to clear all translation history? This action cannot be undone."
        confirmLabel="Clear All"
        cancelLabel="Cancel"
        onConfirm={handleClearHistory}
        onCancel={() => setShowClearModal(false)}
        danger
      />

      {/* Single Entry Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={showDeleteModal}
        title="Delete History Entry"
        message="Are you sure you want to delete this translation entry?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleDeleteEntry}
        onCancel={() => {
          setDeletingId(null);
          setShowDeleteModal(false);
        }}
        danger
      />
    </div>
  );
}
