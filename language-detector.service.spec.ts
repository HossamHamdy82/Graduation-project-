import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { LanguageDetectorService } from './language-detector.service';

describe('LanguageDetectorService', () => {
  let service: LanguageDetectorService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LanguageDetectorService],
    }).compile();

    service = module.get<LanguageDetectorService>(LanguageDetectorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('detectLanguage', () => {
    describe('with English text', () => {
      it('should detect English text correctly', () => {
        const result = service.detectLanguage('Hello, how are you today?');
        expect(result.language).toBe('en');
        expect(result.confidence).toBeGreaterThanOrEqual(0.7);
      });

      it('should detect simple English text', () => {
        const result = service.detectLanguage('apple banana cat dog');
        expect(result.language).toBe('en');
        expect(result.confidence).toBeGreaterThan(0);
      });

      it('should detect English text with numbers', () => {
        const result = service.detectLanguage('The year 2024 is here');
        expect(result.language).toBe('en');
      });

      it('should detect English text with punctuation', () => {
        const result = service.detectLanguage('Hello! How are you? Great!');
        expect(result.language).toBe('en');
      });
    });

    describe('with Arabic text', () => {
      it('should detect Arabic text correctly', () => {
        const result = service.detectLanguage('السلام عليكم ورحمة الله');
        expect(result.language).toBe('ar');
        expect(result.confidence).toBeGreaterThanOrEqual(0.7);
      });

      it('should detect simple Arabic text', () => {
        const result = service.detectLanguage('مرحبا');
        expect(result.language).toBe('ar');
        expect(result.confidence).toBeGreaterThan(0);
      });

      it('should detect Arabic text with numbers', () => {
        const result = service.detectLanguage('السنة 2024');
        expect(result.language).toBe('ar');
      });
    });

    describe('with language override', () => {
      it('should override detection with English', () => {
        const result = service.detectLanguage('مرحبا', 'en');
        expect(result.language).toBe('en');
        expect(result.confidence).toBe(1.0);
      });

      it('should override detection with Arabic', () => {
        const result = service.detectLanguage('Hello world', 'ar');
        expect(result.language).toBe('ar');
        expect(result.confidence).toBe(1.0);
      });

      it('should return full confidence when overriding', () => {
        const result1 = service.detectLanguage('test text', 'en');
        const result2 = service.detectLanguage('test text', 'ar');

        expect(result1.confidence).toBe(1.0);
        expect(result2.confidence).toBe(1.0);
      });
    });

    describe('with low confidence text', () => {
      it('should default to English when confidence is too low', () => {
        const result = service.detectLanguage('123 456 789');
        expect(result.language).toBe('en');
      });

      it('should default to English for empty text', () => {
        const result = service.detectLanguage('');
        expect(result.language).toBe('en');
        expect(result.confidence).toBe(0);
      });

      it('should default to English for whitespace only', () => {
        const result = service.detectLanguage('   ');
        expect(result.language).toBe('en');
        expect(result.confidence).toBe(0);
      });

      it('should default to English for special characters only', () => {
        const result = service.detectLanguage('!@#$%^&*()');
        expect(result.language).toBe('en');
      });
    });

    describe('with mixed language text', () => {
      it('should prefer dominant language (English)', () => {
        const result = service.detectLanguage(
          'Hello world مرحبا Hello world Hello world',
        );
        expect(result.language).toBe('en');
      });

      it('should prefer dominant language (Arabic)', () => {
        const result = service.detectLanguage(
          'مرحبا Hello مرحبا مرحبا مرحبا',
        );
        expect(result.language).toBe('ar');
      });
    });

    describe('confidence threshold', () => {
      it('should respect the 0.70 threshold', () => {
        const threshold = service.getConfidenceThreshold();
        expect(threshold).toBe(0.7);
      });

      it('should return above threshold for clear Arabic text', () => {
        const threshold = service.getConfidenceThreshold();
        const result = service.detectLanguage('السلام عليكم ورحمة الله');
        expect(result.confidence).toBeGreaterThanOrEqual(threshold);
      });

      it('should return above threshold for clear English text', () => {
        const threshold = service.getConfidenceThreshold();
        const result = service.detectLanguage('The quick brown fox');
        expect(result.confidence).toBeGreaterThanOrEqual(threshold);
      });
    });
  });

  describe('detectLanguageFromSpeech', () => {
    it('should use speech language if confidence is sufficient', () => {
      const speechResult = {
        text: 'some text',
        language: 'ar' as const,
        confidence: 0.85,
      };
      const result = service.detectLanguageFromSpeech(speechResult);
      expect(result.language).toBe('ar');
      expect(result.confidence).toBe(0.85);
    });

    it('should fall back to text detection if speech confidence is low', () => {
      const speechResult = {
        text: 'مرحبا بك',
        language: 'en' as const,
        confidence: 0.5,
      };
      const result = service.detectLanguageFromSpeech(speechResult);
      expect(result.language).toBe('ar');
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('should fall back to text detection if no language provided', () => {
      const speechResult = {
        text: 'Hello world',
      };
      const result = service.detectLanguageFromSpeech(speechResult);
      expect(result.language).toBe('en');
    });

    it('should fall back to text detection if no confidence provided', () => {
      const speechResult = {
        text: 'مرحبا',
        language: 'ar' as const,
      };
      const result = service.detectLanguageFromSpeech(speechResult);
      expect(result.language).toBe('ar');
    });

    it('should handle Arabic speech result correctly', () => {
      const speechResult = {
        text: 'السلام عليكم',
        language: 'ar' as const,
        confidence: 0.9,
      };
      const result = service.detectLanguageFromSpeech(speechResult);
      expect(result.language).toBe('ar');
      expect(result.confidence).toBe(0.9);
    });
  });

  describe('validateLanguageCode', () => {
    it('should accept valid English code', () => {
      expect(() => service.validateLanguageCode('en')).not.toThrow();
    });

    it('should accept valid Arabic code', () => {
      expect(() => service.validateLanguageCode('ar')).not.toThrow();
    });

    it('should reject invalid language code', () => {
      expect(() => service.validateLanguageCode('fr')).toThrow(
        BadRequestException,
      );
    });

    it('should reject unsupported language code', () => {
      expect(() => service.validateLanguageCode('es')).toThrow(
        BadRequestException,
      );
    });

    it('should throw with helpful error message', () => {
      expect(() => service.validateLanguageCode('de')).toThrow(/Supported languages/);
    });

    it('should reject empty language code', () => {
      expect(() => service.validateLanguageCode('')).toThrow(
        BadRequestException,
      );
    });
  });

  describe('utility methods', () => {
    it('should return correct confidence threshold', () => {
      const threshold = service.getConfidenceThreshold();
      expect(threshold).toBe(0.7);
    });

    it('should return correct default language', () => {
      const defaultLang = service.getDefaultLanguage();
      expect(defaultLang).toBe('en');
    });

    it('should return supported languages', () => {
      const supported = service.getSupportedLanguages();
      expect(supported).toContain('en');
      expect(supported).toContain('ar');
      expect(supported.length).toBe(2);
    });

    it('should return immutable supported languages', () => {
      const supported1 = service.getSupportedLanguages();
      const supported2 = service.getSupportedLanguages();
      expect(supported1).not.toBe(supported2); // Different array instances
      expect(supported1).toEqual(supported2); // But same content
    });
  });

  describe('edge cases', () => {
    it('should handle very long English text', () => {
      const longEnglishText = 'hello '.repeat(1000);
      const result = service.detectLanguage(longEnglishText);
      expect(result.language).toBe('en');
    });

    it('should handle very long Arabic text', () => {
      const longArabicText = 'مرحبا '.repeat(1000);
      const result = service.detectLanguage(longArabicText);
      expect(result.language).toBe('ar');
    });

    it('should handle single character English', () => {
      const result = service.detectLanguage('a');
      expect(result.language).toBe('en');
    });

    it('should handle single Arabic character', () => {
      const result = service.detectLanguage('م');
      expect(result.language).toBe('ar');
    });

    it('should handle text with URLs', () => {
      const result = service.detectLanguage('Check https://example.com for more');
      expect(result.language).toBe('en');
    });

    it('should handle text with emoji (if included)', () => {
      const result = service.detectLanguage('Hello world 😊');
      expect(result.language).toBe('en');
    });

    it('should handle text with newlines', () => {
      const result = service.detectLanguage('Hello\nworld\nhow are you');
      expect(result.language).toBe('en');
    });

    it('should handle text with tabs', () => {
      const result = service.detectLanguage('Hello\tworld\thow are you');
      expect(result.language).toBe('en');
    });
  });

  describe('consistency', () => {
    it('should return consistent results for same input', () => {
      const text = 'Hello, this is a test message';
      const result1 = service.detectLanguage(text);
      const result2 = service.detectLanguage(text);

      expect(result1.language).toBe(result2.language);
      expect(result1.confidence).toBe(result2.confidence);
    });

    it('should maintain confidence ordering for strong signals', () => {
      const englishText = 'The quick brown fox jumps over the lazy dog';
      const arabicText = 'السلام عليكم ورحمة الله وبركاته';

      const englishResult = service.detectLanguage(englishText);
      const arabicResult = service.detectLanguage(arabicText);

      expect(englishResult.confidence).toBeGreaterThan(0.5);
      expect(arabicResult.confidence).toBeGreaterThan(0.5);
    });
  });

  describe('integration scenarios', () => {
    it('should handle full workflow: detect, validate, process', () => {
      const text = 'مرحبا بك في التطبيق';
      const detected = service.detectLanguage(text);

      expect(() => {
        service.validateLanguageCode(detected.language);
      }).not.toThrow();
    });

    it('should handle override workflow: detect then override', () => {
      const text = 'مرحبا';
      let result = service.detectLanguage(text);
      expect(result.language).toBe('ar');

      result = service.detectLanguage(text, 'en');
      expect(result.language).toBe('en');
      expect(result.confidence).toBe(1.0);
    });

    it('should handle speech integration workflow', () => {
      const speechResult = {
        text: 'مرحبا',
        language: 'ar' as const,
        confidence: 0.95,
      };

      const result = service.detectLanguageFromSpeech(speechResult);
      expect(result.language).toBe('ar');

      expect(() => {
        service.validateLanguageCode(result.language);
      }).not.toThrow();
    });
  });
});
