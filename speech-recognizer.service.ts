import { Injectable, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import FormData = require('form-data');

/**
 * Response type for speech recognition results
 * Requirements: 2.5 - Return recognized text with confidence metadata
 */
export interface SpeechRecognitionResult {
  text: string;
  confidence: number;
  language: 'en' | 'ar';
}

/**
 * Speech Recognizer Service
 * 
 * Converts audio/voice input to text and detects language
 * Handles error scenarios: empty audio, unintelligible speech, network errors, unsupported formats
 * 
 * Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 9.3, 9.4, 9.5
 */
@Injectable()
export class SpeechRecognizerService {
  private readonly asrUrl: string;
  private readonly supportedFormats = ['WAV', 'MP3', 'AAC'];

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    // Get ASR (Automatic Speech Recognition) URL from config
    // Requirement: 2.1 - Speech_Recognizer SHALL convert audio input to text
    this.asrUrl = this.configService.get<string>(
      'ASR_URL',
      'http://127.0.0.1:8000/asr',
    );
  }

  /**
   * Recognizes speech from audio input and returns text with confidence and language detection
   * 
   * Accepts:
   * - Audio buffer (file data)
   * - Optional language parameter (for explicit specification or override)
   * 
   * Returns:
   * - Recognized text
   * - Confidence score (0-1)
   * - Detected language ('en' or 'ar')
   * 
   * Handles:
   * - Empty/silent audio (Requirement: 2.3)
   * - Unintelligible speech (Requirement: 2.4)
   * - Network errors (Requirement: 9.3)
   * - Unsupported audio formats (Requirement: 9.4)
   * - Unrecognizable speech (Requirement: 9.5)
   */
  async recognizeSpeech(
    audioBuffer: Buffer,
    filename: string = 'audio.wav',
    mimeType: string = 'audio/wav',
    preferredLanguage?: 'en' | 'ar',
  ): Promise<SpeechRecognitionResult> {
    // Requirement: 2.3 - Handle empty/silent audio
    if (!audioBuffer || audioBuffer.length === 0) {
      throw new BadRequestException('Audio input is empty or silent');
    }

    // Validate audio format (Requirement: 9.4 - Unsupported audio format)
    const format = this.extractAudioFormat(filename, mimeType);
    if (!this.supportedFormats.includes(format.toUpperCase())) {
      throw new BadRequestException(
        `Unsupported audio format. Supported formats: ${this.supportedFormats.join(', ')}`,
      );
    }

    try {
      // Create FormData for multipart request to ASR service
      const form = new FormData();
      form.append('audio', audioBuffer, {
        filename,
        contentType: mimeType || 'audio/wav',
      });

      // Pass preferred language to ASR service if specified
      if (preferredLanguage) {
        form.append('language', preferredLanguage);
      }

      // Call external ASR service
      // Requirement: 2.1 - Convert audio input to text
      // Requirement: 2.2 - Detect language of audio input
      const response = await firstValueFrom(
        this.httpService.post(this.asrUrl, form, {
          headers: form.getHeaders(),
        }),
      );

      // Parse ASR response
      const text = response.data?.text?.trim();
      const confidence = response.data?.confidence || 0.95;
      const detectedLanguage = response.data?.language || 'en';

      // Requirement: 2.4 - Handle unintelligible speech
      if (!text || text.length === 0) {
        throw new BadRequestException('Speech not recognized');
      }

      // Validate confidence threshold
      // If confidence is very low, treat as unintelligible
      if (confidence < 0.3) {
        throw new BadRequestException('Speech not recognized');
      }

      // Requirement: 2.5 - Return recognized text with confidence metadata
      // Requirement: 2.2 - Return detected language
      return {
        text,
        confidence,
        language: detectedLanguage === 'ar' ? 'ar' : 'en',
      };
    } catch (error) {
      // Handle network errors (Requirement: 9.3)
      if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
        throw new InternalServerErrorException(
          'Speech recognition network error',
        );
      }

      // Requirement: 9.5 - Handle unrecognizable speech
      if (error instanceof BadRequestException) {
        throw error;
      }

      // Log error for debugging (Requirement: 2.6 - notify User with descriptive error)
      console.error('Speech recognition error:', {
        message: error.message,
        code: error.code,
        response: error.response?.data,
      });

      // Requirement: 9.5 - Return descriptive error for speech recognition failure
      if (error.response?.status === 400) {
        throw new BadRequestException('Speech not recognized');
      }

      throw new InternalServerErrorException(
        'Speech recognition failed. Please try again.',
      );
    }
  }

  /**
   * Extract audio format from filename or MIME type
   * Supports: WAV, MP3, AAC
   */
  private extractAudioFormat(filename: string, mimeType: string): string {
    // Try MIME type first
    if (mimeType) {
      if (mimeType.includes('wav')) return 'wav';
      if (mimeType.includes('mp3') || mimeType.includes('mpeg')) return 'mp3';
      if (mimeType.includes('aac')) return 'aac';
    }

    // Fall back to filename extension
    const ext = filename?.split('.')?.pop()?.toLowerCase() || 'wav';
    return ext;
  }

  /**
   * Validate audio buffer for basic requirements before processing
   * This is a pre-check before sending to external service
   */
  async validateAudioInput(audioBuffer: Buffer): Promise<boolean> {
    if (!audioBuffer) {
      throw new BadRequestException('Audio input is required');
    }

    if (audioBuffer.length === 0) {
      throw new BadRequestException('Audio input is empty or silent');
    }

    // Basic validation: audio buffer should have minimum size (at least 100 bytes)
    if (audioBuffer.length < 100) {
      throw new BadRequestException('Audio input is too short or empty');
    }

    return true;
  }
}
