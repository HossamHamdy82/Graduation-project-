import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { of, throwError } from 'rxjs';
import { SpeechRecognizerService } from './speech-recognizer.service';

/**
 * Unit tests for SpeechRecognizerService
 * 
 * Tests: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 9.3, 9.4, 9.5
 */
describe('SpeechRecognizerService', () => {
  let service: SpeechRecognizerService;
  let httpService: HttpService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SpeechRecognizerService,
        {
          provide: HttpService,
          useValue: {
            post: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key, defaultValue) => defaultValue),
          },
        },
      ],
    }).compile();

    service = module.get<SpeechRecognizerService>(SpeechRecognizerService);
    httpService = module.get<HttpService>(HttpService);
    configService = module.get<ConfigService>(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('recognizeSpeech', () => {
    const mockAudioBuffer = Buffer.from('mock audio data for testing');

    // Requirement: 2.1 - Convert audio input to text
    describe('audio-to-text conversion', () => {
      it('should convert audio buffer to text successfully', async () => {
        const expectedText = 'Hello world';
        const expectedConfidence = 0.95;

        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: expectedText,
              confidence: expectedConfidence,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.text).toBe(expectedText);
        expect(result.confidence).toBe(expectedConfidence);
        expect(result.language).toBe('en');
      });

      it('should trim whitespace from recognized text', async () => {
        const textWithWhitespace = '  Hello world  ';

        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: textWithWhitespace,
              confidence: 0.9,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.text).toBe('Hello world');
      });

      it('should use default confidence of 0.95 when not provided', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'test',
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.confidence).toBe(0.95);
      });
    });

    // Requirement: 2.2 - Detect language from audio
    describe('language detection', () => {
      it('should detect English language from audio', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'Hello world',
              confidence: 0.95,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.language).toBe('en');
      });

      it('should detect Arabic language from audio', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'مرحبا',
              confidence: 0.92,
              language: 'ar',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.language).toBe('ar');
      });

      it('should default to English when language is not detected', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'test',
              confidence: 0.9,
              // language not provided
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.language).toBe('en');
      });

      it('should accept preferred language parameter', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'test',
              confidence: 0.9,
              language: 'ar',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
          'ar',
        );

        expect(result.language).toBe('ar');
      });
    });

    // Requirement: 2.3 - Handle empty/silent audio
    describe('empty/silent audio handling', () => {
      it('should throw error for empty audio buffer', async () => {
        const emptyBuffer = Buffer.alloc(0);

        await expect(
          service.recognizeSpeech(emptyBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(BadRequestException);

        await expect(
          service.recognizeSpeech(emptyBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow('Audio input is empty or silent');
      });

      it('should throw error for null audio buffer', async () => {
        await expect(
          service.recognizeSpeech(null as any, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(BadRequestException);
      });

      it('should throw error for undefined audio buffer', async () => {
        await expect(
          service.recognizeSpeech(undefined as any, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(BadRequestException);
      });
    });

    // Requirement: 2.4 - Handle unintelligible speech
    describe('unintelligible speech handling', () => {
      it('should throw error when recognized text is empty', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: '',
              confidence: 0.1,
              language: 'en',
            },
          } as any),
        );

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(BadRequestException);

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow('Speech not recognized');
      });

      it('should throw error when confidence is very low', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'garbled',
              confidence: 0.2, // Below 0.3 threshold
              language: 'en',
            },
          } as any),
        );

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(BadRequestException);

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow('Speech not recognized');
      });

      it('should throw error when ASR returns 400 status', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          throwError(() => ({
            response: { status: 400, data: 'Bad request' },
          })),
        );

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(BadRequestException);

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow('Speech not recognized');
      });
    });

    // Requirement: 2.5 - Return recognized text with confidence metadata
    describe('confidence metadata', () => {
      it('should return confidence score between 0 and 1', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'test',
              confidence: 0.87,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.confidence).toBe(0.87);
        expect(result.confidence).toBeGreaterThanOrEqual(0);
        expect(result.confidence).toBeLessThanOrEqual(1);
      });

      it('should accept high confidence scores', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'high confidence text',
              confidence: 0.99,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.confidence).toBe(0.99);
      });
    });

    // Requirement: 9.4 - Handle unsupported audio formats
    describe('unsupported audio format handling', () => {
      it('should reject WAV format with invalid MIME type', async () => {
        await expect(
          service.recognizeSpeech(
            mockAudioBuffer,
            'audio.xyz',
            'audio/xyz',
          ),
        ).rejects.toThrow(BadRequestException);

        await expect(
          service.recognizeSpeech(
            mockAudioBuffer,
            'audio.xyz',
            'audio/xyz',
          ),
        ).rejects.toThrow(
          /Unsupported audio format/,
        );
      });

      it('should accept WAV format', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'test',
              confidence: 0.9,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'audio/wav',
        );

        expect(result.text).toBe('test');
      });

      it('should accept MP3 format', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'test',
              confidence: 0.9,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.mp3',
          'audio/mpeg',
        );

        expect(result.text).toBe('test');
      });

      it('should accept AAC format', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'test',
              confidence: 0.9,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.aac',
          'audio/aac',
        );

        expect(result.text).toBe('test');
      });

      it('should check filename extension when MIME type is invalid', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: 'test',
              confidence: 0.9,
              language: 'en',
            },
          } as any),
        );

        const result = await service.recognizeSpeech(
          mockAudioBuffer,
          'audio.wav',
          'application/octet-stream',
        );

        expect(result.text).toBe('test');
      });
    });

    // Requirement: 9.3 - Handle network errors
    describe('network error handling', () => {
      it('should handle connection refused errors', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          throwError(() => ({
            code: 'ECONNREFUSED',
            message: 'Connection refused',
          })),
        );

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(InternalServerErrorException);

        jest.spyOn(httpService, 'post').mockReturnValue(
          throwError(() => ({
            code: 'ECONNREFUSED',
            message: 'Connection refused',
          })),
        );
        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow('Speech recognition network error');
      });

      it('should handle connection not found errors', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          throwError(() => ({
            code: 'ENOTFOUND',
            message: 'Not found',
          })),
        );

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(InternalServerErrorException);

        jest.spyOn(httpService, 'post').mockReturnValue(
          throwError(() => ({
            code: 'ENOTFOUND',
            message: 'Not found',
          })),
        );
        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow('Speech recognition network error');
      });

      it('should handle generic network errors', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          throwError(() => new Error('Network error')),
        );

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow(InternalServerErrorException);
      });
    });

    // Requirement: 9.5 - Unrecognizable speech handling
    describe('unrecognizable speech handling', () => {
      it('should throw error with descriptive message for unrecognizable speech', async () => {
        jest.spyOn(httpService, 'post').mockReturnValue(
          of({
            data: {
              text: '',
              confidence: 0.1,
              language: 'en',
            },
          } as any),
        );

        await expect(
          service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav'),
        ).rejects.toThrow('Speech not recognized');
      });
    });

    // Requirement: 2.6 - Error logging
    describe('error logging', () => {
      it('should log detailed error information when recognition fails', async () => {
        const consoleErrorSpy = jest
          .spyOn(console, 'error')
          .mockImplementation();

        jest.spyOn(httpService, 'post').mockReturnValue(
          throwError(() => ({
            code: 'UNKNOWN_ERROR',
            message: 'Unknown error',
            response: { data: 'error details' },
          })),
        );

        try {
          await service.recognizeSpeech(mockAudioBuffer, 'audio.wav', 'audio/wav');
        } catch (e) {
          // Expected to throw
        }

        expect(consoleErrorSpy).toHaveBeenCalledWith(
          'Speech recognition error:',
          expect.objectContaining({
            message: 'Unknown error',
          }),
        );

        consoleErrorSpy.mockRestore();
      });
    });
  });

  describe('validateAudioInput', () => {
    it('should validate audio buffer successfully', async () => {
      const validBuffer = Buffer.alloc(150, 'valid audio data');

      const result = await service.validateAudioInput(validBuffer);

      expect(result).toBe(true);
    });

    it('should throw error for null audio buffer', async () => {
      await expect(service.validateAudioInput(null as any)).rejects.toThrow(
        BadRequestException,
      );

      await expect(service.validateAudioInput(null as any)).rejects.toThrow(
        'Audio input is required',
      );
    });

    it('should throw error for empty audio buffer', async () => {
      const emptyBuffer = Buffer.alloc(0);

      await expect(service.validateAudioInput(emptyBuffer)).rejects.toThrow(
        BadRequestException,
      );

      await expect(service.validateAudioInput(emptyBuffer)).rejects.toThrow(
        'Audio input is empty or silent',
      );
    });

    it('should throw error for very small audio buffer', async () => {
      const tinyBuffer = Buffer.from('x');

      await expect(service.validateAudioInput(tinyBuffer)).rejects.toThrow(
        BadRequestException,
      );

      await expect(service.validateAudioInput(tinyBuffer)).rejects.toThrow(
        'Audio input is too short or empty',
      );
    });

    it('should accept buffer with minimum size', async () => {
      const minBuffer = Buffer.alloc(100);

      const result = await service.validateAudioInput(minBuffer);

      expect(result).toBe(true);
    });
  });

  describe('edge cases', () => {
    it('should handle very long audio text', async () => {
      const longText = 'word '.repeat(1000);

      jest.spyOn(httpService, 'post').mockReturnValue(
        of({
          data: {
            text: longText,
            confidence: 0.85,
            language: 'en',
          },
        } as any),
      );

      const result = await service.recognizeSpeech(
        Buffer.from('audio'),
        'audio.wav',
        'audio/wav',
      );

      expect(result.text.length).toBeGreaterThan(0);
    });

    it('should handle multiple consecutive spaces in recognized text', async () => {
      const textWithSpaces = 'hello   world';

      jest.spyOn(httpService, 'post').mockReturnValue(
        of({
          data: {
            text: textWithSpaces,
            confidence: 0.9,
            language: 'en',
          },
        } as any),
      );

      const result = await service.recognizeSpeech(
        Buffer.from('audio'),
        'audio.wav',
        'audio/wav',
      );

      expect(result.text).toBe('hello   world');
    });

    it('should handle Arabic characters in recognized text', async () => {
      const arabicText = 'مرحبا بك';

      jest.spyOn(httpService, 'post').mockReturnValue(
        of({
          data: {
            text: arabicText,
            confidence: 0.92,
            language: 'ar',
          },
        } as any),
      );

      const result = await service.recognizeSpeech(
        Buffer.from('audio'),
        'audio.wav',
        'audio/wav',
      );

      expect(result.text).toBe(arabicText);
      expect(result.language).toBe('ar');
    });

    it('should handle special characters in recognized text', async () => {
      const specialText = "don't can't I'm";

      jest.spyOn(httpService, 'post').mockReturnValue(
        of({
          data: {
            text: specialText,
            confidence: 0.9,
            language: 'en',
          },
        } as any),
      );

      const result = await service.recognizeSpeech(
        Buffer.from('audio'),
        'audio.wav',
        'audio/wav',
      );

      expect(result.text).toBe(specialText);
    });
  });
});
