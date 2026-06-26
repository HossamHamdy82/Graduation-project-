import { Injectable } from '@nestjs/common';

@Injectable()
export class SpellingCorrectionService {
    /**
     * Calculates Levenshtein distance between two strings
     */
    public levenshtein(a: string, b: string): number {
        const matrix: number[][] = [];

        // Increment along the first column of each row
        for (let i = 0; i <= b.length; i++) {
            matrix[i] = [i];
        }

        // Increment each column in the first row
        for (let j = 0; j <= a.length; j++) {
            matrix[0][j] = j;
        }

        // Fill in the rest of the matrix
        for (let i = 1; i <= b.length; i++) {
            for (let j = 1; j <= a.length; j++) {
                if (b.charAt(i - 1) === a.charAt(j - 1)) {
                    matrix[i][j] = matrix[i - 1][j - 1];
                } else {
                    matrix[i][j] = Math.min(
                        matrix[i - 1][j - 1] + 1, // substitution
                        Math.min(matrix[i][j - 1] + 1, // insertion
                            matrix[i - 1][j] + 1) // deletion
                    );
                }
            }
        }

        return matrix[b.length][a.length];
    }

    /**
     * Corrects the text by splitting into words and finding closest dictionary match
     * Only corrects if the typo distance is very small (1 or 2 edits)
     */
    public correctText(text: string, dictionaryKeys: string[]): { correctedText: string, corrections: { original: string, corrected: string }[] } {
        const words = text.split(/(\s+)/); // Preserve whitespace
        const corrections: { original: string, corrected: string }[] = [];

        // Build a set of ALL valid individual words from the dictionary, 
        // including words that only appear inside phrases (e.g., "vice" from "vice president")
        const validVocabulary = new Set<string>();
        for (const key of dictionaryKeys) {
            const parts = key.split(' ');
            for (const p of parts) {
                validVocabulary.add(p);
            }
        }

        const correctedWords = words.map(word => {
            // STRICT RULE 1: Do not correct very short words (< 4 chars) to prevent chaos
            if (word.trim().length <= 3) return word;

            const cleanWord = word.trim().toLowerCase().replace(/[^\w\s\u0600-\u06FF]/g, '');
            if (!cleanWord || cleanWord.length <= 3) return word;

            // Fast path: if exact match exists or word is part of a valid phrase, keep it!
            if (dictionaryKeys.includes(cleanWord) || validVocabulary.has(cleanWord)) return word;

            let minDistance = Infinity;
            let bestMatch = cleanWord;

            // Target individual words across the vocabulary, not full phrases
            for (const validWord of Array.from(validVocabulary)) {
                // Optimization: skip strings with length differences that are too large
                if (Math.abs(validWord.length - cleanWord.length) > 2) continue;

                // STRICT RULE 2: Most typos preserve the first letter. 
                // If they don't match, heavily penalize or skip to prevent take->king or vice->dice.
                if (cleanWord.charAt(0) !== validWord.charAt(0)) continue;

                const dist = this.levenshtein(cleanWord, validWord);

                // STRICT RULE 3: Allowed edits threshold
                // - Words 4 to 6 chars: strictly 1 typo allowed
                // - Words 7+ chars: max 2 typos allowed
                const maxAllowedDist = cleanWord.length >= 7 ? 2 : 1;

                if (dist <= maxAllowedDist && dist < minDistance) {
                    minDistance = dist;
                    bestMatch = validWord;
                }
            }

            if (bestMatch !== cleanWord && minDistance !== Infinity) {
                corrections.push({ original: cleanWord, corrected: bestMatch });
                return word.replace(new RegExp(cleanWord, 'i'), bestMatch);
            }

            return word;
        });

        return {
            correctedText: correctedWords.join(''),
            corrections,
        };
    }
}
