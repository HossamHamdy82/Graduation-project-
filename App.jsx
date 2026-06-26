import { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useSearchParams, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { translateText, translateSpeech, predictSignLanguage } from "./services/api";
import Home from "./components/Home";
import SelectInput from "./components/SelectInput";
import AudioRecorder from "./components/AudioRecorder";
import CameraRecorder from "./components/CameraRecorder";
import SignPlayer from "./components/SignPlayer";
import Login from "./components/Login";
import Register from "./components/Register";
import Profile from "./components/Profile";
import History from "./components/History";
import ProtectedRoute from "./components/ProtectedRoute";
import "./App.css";

function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="user-info" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1rem 2rem", background: "#f8f9fa", borderBottom: "1px solid #e9ecef" }}>
      <span style={{ fontWeight: "600", color: "#495057" }}>Welcome, {user?.name}!</span>
      <div style={{ display: "flex", gap: "0.75rem" }}>
        <button onClick={() => navigate("/profile")} className="profile-btn">Profile</button>
        <button onClick={() => navigate("/history")} className="history-btn">History</button>
        <button onClick={logout} className="logout-btn">Logout</button>
      </div>
    </div>
  );
}

function TranslatePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const language = searchParams.get("lang") || "en";
  const inputType = searchParams.get("type") || "text";

  const [text, setText] = useState("");
  const [signSequence, setSignSequence] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [capturedWords, setCapturedWords] = useState([]); // Stores SL2T words
  const [showSignButton, setShowSignButton] = useState(false);
  const [error, setError] = useState("");

  // Load replay data from History if present
  useEffect(() => {
    if (location.state?.replayVideos) {
      // Legacy replay from history - reconstruct minimal signSequence from URLs
      const urls = location.state.replayVideos;
      const legacySeq = urls.map((url) => ({
        displayLabel: url.split('/').pop()?.replace('.mp4', '') || '?',
        sourceKey: '',
        type: 'word',
        videoUrl: url,
        wordsConsumed: 1,
      }));
      setSignSequence(legacySeq);
      setStats(null);
      setTranscript(location.state.replayNormalized || "");
      setText(location.state.replayText || "");
      setShowSignButton(false);
    }
  }, [location.state]);

  const handleTextSubmit = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await translateText(text, language);
      setSignSequence(res.signSequence || []);
      setStats(res.stats || null);
      setTranscript(res.normalizedText || "");
      setShowSignButton(false);
    } catch (err) {
      setError(err.message || "Failed to translate text.");
    } finally {
      setLoading(false);
    }
  };

  const handleAudioSubmit = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setLoading(true);
    setError("");
    try {
      const res = await translateSpeech(file, language);
      setTranscript(res.transcript || "");
      setVideos([]);
      setShowSignButton(true);
    } catch (err) {
      setError(err.message || "Failed to transcribe audio.");
    } finally {
      setLoading(false);
    }
  };

  const handleRecordingComplete = async (audioFile) => {
    setLoading(true);
    setError("");
    try {
      const res = await translateSpeech(audioFile, language);
      setTranscript(res.transcript || "");
      setVideos([]);
      setShowSignButton(true);
    } catch (err) {
      setError(err.message || "Failed to transcribe recording.");
    } finally {
      setLoading(false);
    }
  };

  const handleCameraComplete = async (videoBlob) => {
    setLoading(true);
    setError("");
    try {
      const res = await predictSignLanguage(videoBlob, language, capturedWords);
      if (res.success) {
        setCapturedWords(res.words || []);
        setTranscript(res.formattedSentence || "");
      } else {
        setError("Model failed to establish prediction.");
      }
    } catch (err) {
      setError(err.message || "Failed to process video sign chunk.");
    } finally {
      setLoading(false);
    }
  };

  const handleTranslateToSign = async () => {
    if (!transcript) return;
    setLoading(true);
    setError("");
    try {
      const res = await translateText(transcript, language);
      setSignSequence(res.signSequence || []);
      setStats(res.stats || null);
    } catch (err) {
      setError(err.message || "Failed to translate transcript.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">
      <div className="app-header">
        <h1>SignBridge</h1>
        <div className="header-actions">
          <button className="back-btn" onClick={() => navigate(`/select?lang=${language}`)}>
            ← Back
          </button>
        </div>
      </div>

      <div className="mode-info">
        <div className="mode-badge">
          <span className="mode-label">Mode</span>
          <strong>{inputType.charAt(0).toUpperCase() + inputType.slice(1)}</strong>
        </div>
        <div className="mode-badge language-badge">
          <span className="mode-label">Language</span>
          <strong>{language === "en" ? "English" : "العربية"}</strong>
        </div>
      </div>

      {error && <div className="error-message" style={{ margin: "1rem 2rem", color: "#e53e3e", background: "#fff5f5", padding: "0.75rem", borderRadius: "8px", border: "1px solid #fed7d7" }}>{error}</div>}

      <div className="translation-container">
        {/* Left Side: Input */}
        <div className="input-section">
          <div className="card">
            {/* TEXT MODE */}
            {inputType === "text" && (
              <>
                <h2>{language === "ar" ? "أدخل النص للترجمة" : "Enter Text to Translate"}</h2>
                <textarea
                  placeholder={language === "ar" ? "اكتب النص هنا..." : "Enter text here..."}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  dir={language === "ar" ? "rtl" : "ltr"}
                  className="translation-textarea"
                />
                <button onClick={handleTextSubmit} disabled={loading || !text.trim()}>
                  {loading ? (language === "ar" ? "جاري الترجمة..." : "Translating...") : (language === "ar" ? "ترجمة إلى لغة الإشارة" : "Translate to Sign Language")}
                </button>
              </>
            )}

            {/* AUDIO FILE MODE */}
            {inputType === "audio" && (
              <>
                <h2>{language === "ar" ? "رفع ملف صوتي" : "Upload Audio File"}</h2>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleAudioSubmit}
                  disabled={loading}
                />
                {loading && <p className="loading">Processing audio...</p>}

                {/* Editable Transcript Textarea */}
                {transcript && (
                  <div className="transcript-section">
                    <h3>{language === "ar" ? "النص المكتوب (يمكنك تعديله)" : "Transcript (Editable)"}</h3>
                    <textarea
                      value={transcript}
                      onChange={(e) => setTranscript(e.target.value)}
                      dir={language === "ar" ? "rtl" : "ltr"}
                      style={{
                        width: "100%",
                        minHeight: "80px",
                        padding: "0.5rem",
                        borderRadius: "8px",
                        border: "1px solid #ccc",
                        marginBottom: "1rem",
                        fontSize: "0.95rem",
                        fontFamily: "inherit",
                      }}
                    />
                    {showSignButton && (
                      <button onClick={handleTranslateToSign} disabled={loading}>
                        {loading ? (language === "ar" ? "جاري الترجمة..." : "Translating...") : (language === "ar" ? "ترجمة إلى لغة الإشارة" : "Translate to Sign Language")}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}

            {/* LIVE RECORDING MODE */}
            {inputType === "recording" && (
              <>
                <h2>{language === "ar" ? "تسجيل صوتي مباشر" : "Record Audio"}</h2>
                <AudioRecorder onRecordingComplete={handleRecordingComplete} />
                {loading && <p className="loading">Processing recording...</p>}

                {/* Editable Transcript Textarea */}
                {transcript && (
                  <div className="transcript-section">
                    <h3>{language === "ar" ? "النص المكتوب (يمكنك تعديله)" : "Transcript (Editable)"}</h3>
                    <textarea
                      value={transcript}
                      onChange={(e) => setTranscript(e.target.value)}
                      dir={language === "ar" ? "rtl" : "ltr"}
                      style={{
                        width: "100%",
                        minHeight: "80px",
                        padding: "0.5rem",
                        borderRadius: "8px",
                        border: "1px solid #ccc",
                        marginBottom: "1rem",
                        fontSize: "0.95rem",
                        fontFamily: "inherit",
                      }}
                    />
                    {showSignButton && (
                      <button onClick={handleTranslateToSign} disabled={loading}>
                        {loading ? (language === "ar" ? "جاري الترجمة..." : "Translating...") : (language === "ar" ? "ترجمة إلى لغة الإشارة" : "Translate to Sign Language")}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}

            {/* CAMERA SL2T MODE */}
            {inputType === "camera" && (
              <>
                <h2>{language === "ar" ? "تسجيل فيديو إشارة" : "Sign to Text Camera"}</h2>
                <CameraRecorder onRecordingComplete={handleCameraComplete} language={language} />
                {loading && <p className="loading">Processing sign prediction...</p>}

                {/* Editable Transcript Textarea */}
                {(transcript || capturedWords.length > 0) && (
                  <div className="transcript-section" style={{ marginTop: '1.5rem' }}>
                    <h3>{language === "ar" ? "النص المقروء (يمكنك تعديله)" : "Predicted Text (Editable)"}</h3>
                    <textarea
                      value={transcript}
                      onChange={(e) => setTranscript(e.target.value)}
                      dir={language === "ar" ? "rtl" : "ltr"}
                      style={{
                        width: "100%",
                        minHeight: "80px",
                        padding: "0.5rem",
                        borderRadius: "8px",
                        border: "1px solid #ccc",
                        marginBottom: "1rem",
                        fontSize: "0.95rem",
                        fontFamily: "inherit",
                      }}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button onClick={handleTranslateToSign} disabled={loading} style={{ flex: 1 }}>
                        {loading ? (language === "ar" ? "جاري الترجمة..." : "Translating...") : (language === "ar" ? "عرض كـ إشارة" : "Show as Sign Language")}
                      </button>
                      <button
                        onClick={() => { setCapturedWords([]); setTranscript(""); }}
                        disabled={loading}
                        style={{ background: '#6c757d', padding: '0.5rem 1rem' }}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right Side: Output */}
        <div className="output-section">
          <div className="card">
            <h2>{language === "ar" ? "ترجمة لغة الإشارة" : "Sign Language Translation"}</h2>
            {signSequence.length > 0 ? (
              <SignPlayer
                key={JSON.stringify(signSequence.map((t) => t.videoUrl))}
                signSequence={signSequence}
                stats={stats}
              />
            ) : (
              <div className="empty-output">
                <p>{language === "ar" ? "ستظهر ترجمة لغة الإشارة هنا" : "Sign language translation will appear here"}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function AppContent() {
  const { isAuthenticated, loading } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="auth-loading" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100vh" }}>
        <div className="spinner" style={{ border: "4px solid rgba(0,0,0,0.1)", borderLeftColor: "#6c63ff", borderRadius: "50%", width: "40px", height: "40px", animation: "spin 1s linear infinite" }} />
        <p style={{ marginTop: "1rem" }}>Loading SignBridge...</p>
      </div>
    );
  }

  return (
    <>
      {isAuthenticated && <Header />}
      <Routes>
        {/* Unauthenticated routes */}
        <Route
          path="/login"
          element={
            isAuthenticated ? (
              <Navigate to="/" replace />
            ) : (
              <Login onSwitchToRegister={() => navigate("/register")} />
            )
          }
        />
        <Route
          path="/register"
          element={
            isAuthenticated ? (
              <Navigate to="/" replace />
            ) : (
              <Register onSwitchToLogin={() => navigate("/login")} />
            )
          }
        />

        {/* Authenticated routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Home onLanguageSelect={(lang) => navigate(`/select?lang=${lang}`)} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/select"
          element={
            <ProtectedRoute>
              <SelectPageWrapper />
            </ProtectedRoute>
          }
        />
        <Route
          path="/translate"
          element={
            <ProtectedRoute>
              <TranslatePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile onBack={() => navigate("/")} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <History onBack={() => navigate("/")} />
            </ProtectedRoute>
          }
        />

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

function SelectPageWrapper() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const lang = searchParams.get("lang");

  if (!lang) {
    return <Navigate to="/" replace />;
  }

  return (
    <SelectInput
      language={lang}
      onSelect={(type) => navigate(`/translate?lang=${lang}&type=${type}`)}
      onBack={() => navigate("/")}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
