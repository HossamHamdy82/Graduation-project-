import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import FormData = require('form-data');

@Injectable()
export class Sl2tService {
    constructor(private http: HttpService) { }

    async predictSignFromVideo(file: Express.Multer.File, asrUrl: string): Promise<string> {
        const form = new FormData();
        form.append('file', file.buffer, {
            filename: file.originalname || 'video.webm',
            contentType: file.mimetype || 'video/webm'
        });

        try {
            const resp = await firstValueFrom(
                this.http.post(asrUrl, form, { headers: form.getHeaders() })
            );

            const pred = resp.data?.pred || '';
            return pred.replace('.mp4', ''); // Just in case raw labels have extensions
        } catch (error) {
            console.error('Error reaching SL2T LSTM Model:', error.message);
            throw new InternalServerErrorException('Failed to reach SL2T Machine Learning Service');
        }
    }

    /**
     * Applies Reversal Grammar logic to format signed words nicely into text.
     * i.e. Signs: "SCHOOL I GO" -> Text: "I go to school"
     */
    applyReverseGrammar(words: string[], language: string): string {
        if (words.length === 0) return '';

        // Very basic re-assembler for proof of concept. 
        // True NLP-based reverse generation requires significant logic or an LLM integration.
        let sentence = words.join(' ');

        if (language === 'en') {
            // Pseudo-rules: Add 'to' before locations, 'will' if future time marker exists, etc.
            sentence = sentence.replace(/\b(I) (GO)\b/i, 'I will go to');
            sentence = sentence.replace(/\b(ME)\b/i, 'I');
            // Capitalize first letter
            sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1);
        } else if (language === 'ar') {
            // Arabic pseudo-rules: Return topic-comment to VSO
            // EgSL heavily drops articles, we could append "ال" to certain common nouns 
            // For now, join the signs
        }

        return sentence;
    }
}
