import { Injectable, BadRequestException } from '@nestjs/common';

export interface LanguageDetectionResult {
  language: 'en' | 'ar';
  confidence: number;
}

export interface SpeechRecognitionResult {
  text: string;
  language?: 'en' | 'ar';
  confidence?: number;
}

@Injectable()
export class LanguageDetectorService {
  private readonly CONFIDENCE_THRESHOLD = 0.70;
  private readonly DEFAULT_LANGUAGE = 'en';
  private readonly VALID_LANGUAGES = ['en', 'ar'];

  /**
   * Detects language from text with optional override
   * @param text - Text to analyze
   * @param overrideLanguage - Optional language override ("en" or "ar")
   * @returns Language detection result with language and confidence score
   */
  detectLanguage(
    text: string,
    overrideLanguage?: string,
  ): LanguageDetectionResult {
    // Validate override language if provided
    if (overrideLanguage) {
      this.validateLanguageCode(overrideLanguage);
      return {
        language: overrideLanguage as 'en' | 'ar',
        confidence: 1.0,
      };
    }

    // Detect language from text
    const detectionResult = this.analyzeText(text);

    // Apply confidence threshold
    if (detectionResult.confidence < this.CONFIDENCE_THRESHOLD) {
      return {
        language: this.DEFAULT_LANGUAGE as 'en' | 'ar',
        confidence: detectionResult.confidence,
      };
    }

    return detectionResult;
  }

  /**
   * Detects language from speech recognition result
   * Integrates with speech recognizer output
   * @param speechResult - Result from speech recognition
   * @returns Language detection result
   */
  detectLanguageFromSpeech(
    speechResult: SpeechRecognitionResult,
  ): LanguageDetectionResult {
    // If speech result already has language with sufficient confidence, use it
    if (
      speechResult.language &&
      speechResult.confidence &&
      speechResult.confidence >= this.CONFIDENCE_THRESHOLD
    ) {
      this.validateLanguageCode(speechResult.language);
      return {
        language: speechResult.language as 'en' | 'ar',
        confidence: speechResult.confidence,
      };
    }

    // Fall back to text-based detection
    return this.detectLanguage(speechResult.text);
  }

  /**
   * Validates if a language code is supported
   * @param languageCode - Language code to validate
   * @throws BadRequestException if language is not supported
   */
  validateLanguageCode(languageCode: string): void {
    if (!this.VALID_LANGUAGES.includes(languageCode)) {
      throw new BadRequestException(
        `Language '${languageCode}' is not supported. Supported languages: ${this.VALID_LANGUAGES.join(', ')}`,
      );
    }
  }

  /**
   * Analyzes text to determine if it's Arabic or English
   * Uses character set analysis and heuristics
   * @param text - Text to analyze
   * @returns Detection result with language and confidence
   */
  private analyzeText(text: string): LanguageDetectionResult {
    if (!text || text.trim().length === 0) {
      return {
        language: this.DEFAULT_LANGUAGE as 'en' | 'ar',
        confidence: 0,
      };
    }

    // Count Arabic and English characters
    const arabicCount = this.countArabicCharacters(text);
    const englishCount = this.countEnglishCharacters(text);
    // Calculate confidence scores based on alphabet characters only
    const totalAlphabetChars = arabicCount + englishCount;

    if (totalAlphabetChars === 0) {
      return {
        language: this.DEFAULT_LANGUAGE as 'en' | 'ar',
        confidence: 0,
      };
    }

    const arabicRatio = arabicCount / totalAlphabetChars;
    const englishRatio = englishCount / totalAlphabetChars;

    // Determine language based on character ratios
    if (arabicRatio > englishRatio && arabicRatio > 0) {
      return {
        language: 'ar',
        confidence: this.normalizeConfidence(arabicRatio),
      };
    }

    if (englishRatio > 0) {
      return {
        language: 'en',
        confidence: this.normalizeConfidence(englishRatio),
      };
    }

    // If no clear language characters, default to English with low confidence
    return {
      language: this.DEFAULT_LANGUAGE as 'en' | 'ar',
      confidence: 0,
    };
  }

  /**
   * Counts Arabic characters in text
   * Arabic Unicode range: U+0600 to U+06FF (and extensions)
   * @param text - Text to analyze
   * @returns Count of Arabic characters
   */
  private countArabicCharacters(text: string): number {
    const arabicRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g;
    const matches = text.match(arabicRegex);
    return matches ? matches.length : 0;
  }

  /**
   * Counts English characters in text
   * Includes Latin letters, numbers, and common punctuation
   * @param text - Text to analyze
   * @returns Count of English characters
   */
  private countEnglishCharacters(text: string): number {
    const englishRegex = /[a-zA-Z]/g;
    const matches = text.match(englishRegex);
    return matches ? matches.length : 0;
  }

  /**
   * Normalizes confidence score to 0-1 range
   * Applies a curve to make high confidence scores more pronounced
   * @param ratio - Raw confidence ratio
   * @returns Normalized confidence score (0-1)
   */
  private normalizeConfidence(ratio: number): number {
    // Clamp ratio to 0-1 and apply a slight curve to make strong signals clearer
    const clamped = Math.min(1, Math.max(0, ratio));

    // Apply sigmoid-like transformation for better confidence calibration
    // This makes weak signals weaker and strong signals stronger
    return Math.pow(clamped, 1.2);
  }

  /**
   * Gets the confidence threshold used for language detection
   * @returns Confidence threshold value
   */
  getConfidenceThreshold(): number {
    return this.CONFIDENCE_THRESHOLD;
  }

  /**
   * Gets the default language when detection fails
   * @returns Default language code
   */
  getDefaultLanguage(): string {
    return this.DEFAULT_LANGUAGE;
  }

  /**
   * Gets list of supported languages
   * @returns Array of supported language codes
   */
  getSupportedLanguages(): string[] {
    return [...this.VALID_LANGUAGES];
  }
}
