import { Injectable, Logger } from '@nestjs/common';
import { GoogleGenerativeAI } from '@google/generative-ai';

@Injectable()
export class LlmTransformerService {
    private readonly logger = new Logger(LlmTransformerService.name);
    private genAI: GoogleGenerativeAI | null = null;

    constructor() {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
            this.genAI = new GoogleGenerativeAI(apiKey);
            this.logger.log('LLM Transformer initialized with Gemini API Key.');
        } else {
            this.logger.warn('No GEMINI_API_KEY found in .env. Falling back to local NLP rules.');
        }
    }

    /** Checks if an API key is actively loaded in the backend */
    isConfigured(): boolean {
        return this.genAI !== null;
    }

    /**
     * Passes the text and vocabulary to Gemini 1.5 Flash to retrieve
     * a perfectly contextualized, semantic sign sequence.
     */
    async transformContext(
        text: string,
        language: string,
        availableKeys: string[]
    ): Promise<string[]> {
        if (!this.genAI) {
            throw new Error('LLM is not configured in .env.');
        }

        // Utilize Gemini 1.5 Flash for extreme low-latency processing and JSON-mode
        const model = this.genAI.getGenerativeModel({
            model: 'gemini-1.5-flash',
            generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.1, // Near-zero temperature prevents hallucinations
            },
        });

        const langName = language === 'en' ? 'American Sign Language (ASL)' : 'Egyptian Sign Language (ArSL)';
        const promptLangRule = language === 'ar' ? 'VSO to SOV logic locally if needed, put WH-questions at the end.' : 'Time-Topic-Comment structure.';

        const prompt = `
You are an expert ${langName} interpreter mapping natural text strictly to video vocabulary.
Your task is to transform the provided natural language sentence into a sequence of sign language glosses, capturing the true semantic context.

CRITICAL RULES:
1. You MUST output a strictly formatted JSON array of strings.
2. The strings in your array MUST physically reside in the provided "AVAILABLE_DICTIONARY" list below.
3. SEMANTIC SUBSTITUTION: If the input contains a concept NOT in the dictionary, powerfully map it to the closest semantic synonym that IS in the dictionary (e.g. user says "glad" -> map to "happy", user says "massive" -> map to "big").
4. GRAMMAR: Strip out unnecessary grammar/particles (e.g., "is", "a", "the", "في", "من"). Use ${promptLangRule}
5. FINGER-SPELLING: Only if a word is absolutely critical (like a Proper Noun, a Name, or a highly specific concept) and absolutely cannot be mapped to a synonym, you must trigger a manual fingerspell by formatting the string with the exact prefix "FGN:" followed by the word. (e.g., "FGN:Christopher"). Otherwise, map it to a vocabulary synonym!

AVAILABLE_DICTIONARY (You may only select words from here):
${JSON.stringify(availableKeys)}

USER_SENTENCE:
"${text}"

Respond ONLY with the JSON array format.
`;

        try {
            const result = await model.generateContent(prompt);
            const output = result.response.text();

            const parsedArray: string[] = JSON.parse(output);
            this.logger.log(`LLM successfully mapped sentence into ${parsedArray.length} semantic tokens.`);
            return parsedArray;
        } catch (error) {
            this.logger.error('Failed to generate LLM context array', error);
            throw error;
        }
    }
}
