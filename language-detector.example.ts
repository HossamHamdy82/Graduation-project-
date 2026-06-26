/**
 * Language Detector Service Usage Examples
 * 
 * This file demonstrates how to use the LanguageDetectorService
 * in various scenarios within the SignBridge application.
 */

import { LanguageDetectorService } from './language-detector.service';

// Example 1: Basic text language detection
export function exampleBasicDetection(service: LanguageDetectorService) {
  const englishText = 'Hello, how are you doing today?';
  const result = service.detectLanguage(englishText);

  console.log('English Detection:', result);
  // Output: { language: 'en', confidence: 0.95 }

  const arabicText = 'السلام عليكم ورحمة الله وبركاته';
  const arabicResult = service.detectLanguage(arabicText);

  console.log('Arabic Detection:', arabicResult);
  // Output: { language: 'ar', confidence: 0.98 }
}

// Example 2: Using language override
export function exampleLanguageOverride(service: LanguageDetectorService) {
  const ambiguousText = 'مرحبا'; // Arabic word

  // Auto-detect
  const autoDetect = service.detectLanguage(ambiguousText);
  console.log('Auto-detected:', autoDetect.language); // 'ar'

  // Override detection
  const overridden = service.detectLanguage(ambiguousText, 'en');
  console.log('Overridden:', overridden.language); // 'en'
  console.log('Override confidence:', overridden.confidence); // 1.0
}

// Example 3: Speech recognition integration
export function exampleSpeechIntegration(service: LanguageDetectorService) {
  // Simulate speech recognition result
  const speechResult = {
    text: 'Hello there friend',
    language: 'en' as const,
    confidence: 0.92,
  };

  const detectedLanguage = service.detectLanguageFromSpeech(speechResult);
  console.log('Speech Language:', detectedLanguage);
  // Output: { language: 'en', confidence: 0.92 }

  // When speech confidence is low, fall back to text analysis
  const lowConfidenceSpeech = {
    text: 'مرحبا بك',
    language: 'en' as const,
    confidence: 0.3, // Below threshold
  };

  const fallbackResult = service.detectLanguageFromSpeech(lowConfidenceSpeech);
  console.log('Fallback to text detection:', fallbackResult);
  // Output: { language: 'ar', confidence: 0.85 }
}

// Example 4: Language validation
export function exampleLanguageValidation(service: LanguageDetectorService) {
  try {
    service.validateLanguageCode('en');
    console.log('English (en) is valid');
  } catch (error) {
    console.error('Invalid language code');
  }

  try {
    service.validateLanguageCode('ar');
    console.log('Arabic (ar) is valid');
  } catch (error) {
    console.error('Invalid language code');
  }

  try {
    service.validateLanguageCode('fr');
    console.log('French (fr) is valid');
  } catch (error) {
    console.error('French is not supported');
  }
}

// Example 5: Handling mixed language content
export function exampleMixedLanguage(service: LanguageDetectorService) {
  // Text with both English and Arabic
  const mixedText = 'Hello مرحبا how are you اليوم test';

  const result = service.detectLanguage(mixedText);
  console.log('Mixed language detection:', result);
  // Detection favors the dominant language

  // For translation workflow: Always pass explicit language if known
  const result_en = service.detectLanguage(mixedText, 'en');
  const result_ar = service.detectLanguage(mixedText, 'ar');

  console.log('Explicitly set to English:', result_en.language); // 'en'
  console.log('Explicitly set to Arabic:', result_ar.language); // 'ar'
}

// Example 6: Using in a translation controller
export function exampleControllerUsage(
  service: LanguageDetectorService,
  textToTranslate: string,
  userProvidedLanguage?: string,
) {
  // First, detect language (user can override)
  const languageResult = service.detectLanguage(textToTranslate, userProvidedLanguage);

  // Validate the detected language
  service.validateLanguageCode(languageResult.language);

  // Now use the language for translation
  console.log(`Translating from ${languageResult.language}`, {
    language: languageResult.language,
    confidence: languageResult.confidence,
    text: textToTranslate,
  });

  return languageResult.language;
}

// Example 7: Using utility methods
export function exampleUtilityMethods(service: LanguageDetectorService) {
  const threshold = service.getConfidenceThreshold();
  console.log('Confidence Threshold:', threshold); // 0.7

  const defaultLang = service.getDefaultLanguage();
  console.log('Default Language:', defaultLang); // 'en'

  const supported = service.getSupportedLanguages();
  console.log('Supported Languages:', supported); // ['en', 'ar']
}

// Example 8: Error handling
export function exampleErrorHandling(service: LanguageDetectorService) {
  try {
    // This will throw BadRequestException
    service.validateLanguageCode('es'); // Spanish not supported
  } catch (error: any) {
    console.error('Validation Error:', error.message);
    // Output: Language 'es' is not supported. Supported languages: en, ar
  }
}

// Example 9: Low confidence handling
export function exampleLowConfidence(service: LanguageDetectorService) {
  // Numbers and special characters have low confidence
  const numbersOnly = '123 456 789';
  const result = service.detectLanguage(numbersOnly);

  console.log('Low confidence result:', result);
  // Output: { language: 'en', confidence: 0 }
  // Falls back to default language due to low confidence

  // Empty text has zero confidence
  const empty = '';
  const emptyResult = service.detectLanguage(empty);
  console.log('Empty text result:', emptyResult);
  // Output: { language: 'en', confidence: 0 }
}

// Example 10: Integration with translate workflow
export async function exampleTranslateWorkflow(
  service: LanguageDetectorService,
  userText: string,
  userLanguage?: string,
) {
  // Step 1: Detect language
  const detection = service.detectLanguage(userText, userLanguage);

  // Step 2: Validate language
  try {
    service.validateLanguageCode(detection.language);
  } catch (error) {
    console.error('Invalid language detected');
    throw error;
  }

  // Step 3: Proceed with translation based on detected language
  console.log(`Processing translation with language: ${detection.language}`);
  console.log(`Confidence: ${(detection.confidence * 100).toFixed(1)}%`);

  // Step 4: If confidence is below threshold, you might want to notify the user
  if (detection.confidence < service.getConfidenceThreshold()) {
    console.warn('Low confidence in language detection. User override recommended.');
  }

  return detection;
}
