import { useState } from "react";
import "../styles/SelectInput.css";

export default function SelectInput({ onSelect, onBack, language }) {
  const [selected, setSelected] = useState(null);

  const handleSelect = (inputType) => {
    setSelected(inputType);
    onSelect(inputType);
  };

  const getLanguageDisplay = () => {
    return language === "en" ? "English" : "العربية";
  };

  return (
    <div className="select-input-container">
      <div className="select-input-card">
        <h1>SignBridge</h1>
        <p className="subtitle">Choose your input type to get started</p>
        <p className="language-info">Language: {getLanguageDisplay()}</p>

        <div className="input-options">
          <div
            className={`option text-option ${selected === "text" ? "active" : ""}`}
            onClick={() => handleSelect("text")}
          >
            <div className="icon">📝</div>
            <h3>Text</h3>
            <p>Type or paste your text to translate to sign language</p>
          </div>

          <div
            className={`option audio-option ${selected === "audio" ? "active" : ""}`}
            onClick={() => handleSelect("audio")}
          >
            <div className="icon">📤</div>
            <h3>Upload Audio</h3>
            <p>Upload an audio file to transcribe and translate</p>
          </div>

          <div
            className={`option recording-option ${selected === "recording" ? "active" : ""}`}
            onClick={() => handleSelect("recording")}
          >
            <div className="icon">🎤</div>
            <h3>Live Recording</h3>
            <p>Record audio using your microphone</p>
          </div>

          <div
            className={`option video-option ${selected === "camera" ? "active" : ""}`}
            onClick={() => handleSelect("camera")}
          >
            <div className="icon">🎥</div>
            <h3>Sign Language Video</h3>
            <p>Use your camera to translate sign language</p>
          </div>
        </div>

        <div className="back-section">
          <button className="back-btn" onClick={onBack}>
            ← Change Language
          </button>
        </div>

        {selected && (
          <p className="selected-info">✓ {selected.charAt(0).toUpperCase() + selected.slice(1)} mode selected</p>
        )}
      </div>
    </div>
  );
}
