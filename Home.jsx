import { useState } from "react";
import "../styles/Home.css";

export default function Home({ onLanguageSelect }) {
  const [selectedLanguage, setSelectedLanguage] = useState(null);

  const handleLanguageSelect = (language) => {
    setSelectedLanguage(language);
    onLanguageSelect(language);
  };

  return (
    <div className="home-container">
      <div className="home-card">
        <h1>SignBridge</h1>
        <p className="subtitle">Choose your language to get started</p>

        <div className="language-selection">
          <div className="language-options">
            <div
              className={`language-option english ${selectedLanguage === "en" ? "active" : ""}`}
              onClick={() => handleLanguageSelect("en")}
            >
              <div className="flag">🇺🇸</div>
              <h3>English</h3>
              <p>Sign language translation in English</p>
            </div>

            <div
              className={`language-option arabic ${selectedLanguage === "ar" ? "active" : ""}`}
              onClick={() => handleLanguageSelect("ar")}
            >
              <div className="flag">🇸🇦</div>
              <h3>العربية</h3>
              <p>ترجمة لغة الإشارة باللغة العربية</p>
            </div>
          </div>
        </div>

        {selectedLanguage && (
          <div className="continue-section">
            <p className="selected-info">
              ✓ {selectedLanguage === "en" ? "English" : "العربية"} selected
            </p>
            <button className="continue-btn" onClick={() => onLanguageSelect(selectedLanguage)}>
              Continue →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}