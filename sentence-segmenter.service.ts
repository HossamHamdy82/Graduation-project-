import { Injectable } from '@nestjs/common';

export type SignTokenType = 'phrase' | 'word' | 'fingerspell' | 'skip';

export interface SignToken {
    /** The display label shown to the user (original surface form) */
    displayLabel: string;
    /** The dictionary key that was matched */
    sourceKey: string;
    /** Type of resolution for this token */
    type: SignTokenType;
    /** Full URL to the video asset (null for fingerspell / skip) */
    videoUrl: string | null;
    /** Number of source words this token consumed */
    wordsConsumed: number;
}

@Injectable()
export class SentenceSegmenterService {
    /**
     * MAX n-gram window: try up to 4-word phrases first, then fallback
     * to single words, then to fingerspelling individual characters.
     */
    private readonly MAX_NGRAM = 4;

    /**
     * Words that carry no sign meaning and should be silently dropped.
     * These are left over after grammar transformation (copula, auxiliaries etc.)
     */
    private readonly SKIP_WORDS_EN = new Set([
        'is', 'are', 'am', 'was', 'were', 'be', 'been', 'being',
        'a', 'an', 'the',
        'do', 'does', 'did', 'will', 'would', 'shall', 'should',
        'can', 'could', 'may', 'might', 'must', 'have', 'has', 'had',
        'to', 'of', 'in', 'on', 'at', 'by', 'for', 'with', 'from',
        'that', 'this', 'these', 'those',
    ]);

    /**
     * Segments a normalized, grammar-transformed token array into
     * a sequence of SignTokens using greedy longest-match (N-gram).
     *
     * @param words       The token array after grammar transformation & normalization
     * @param dict        The language dictionary (key → filename)
     * @param baseUrl     The server base URL for asset URLs
     * @param langPath    'en' | 'ar'
     * @param language    'en' | 'ar'
     */
    segment(
        words: string[],
        dict: Record<string, string>,
        baseUrl: string,
        langPath: string,
        language: string,
    ): SignToken[] {
        const tokens: SignToken[] = [];

        // ── STRICT WORD-LEVEL REQUIREMENT: Arabic bypasses sentence-level rules ──
        const skipSet = language === 'en' ? this.SKIP_WORDS_EN : new Set();
        let i = 0;

        while (i < words.length) {
            const word = words[i];

            // ------- 1. Skip insignificant grammar words (English Sentence-Level only) -------
            if (skipSet.has(word) || word.length === 0) {
                tokens.push({
                    displayLabel: word,
                    sourceKey: word,
                    type: 'skip',
                    videoUrl: null,
                    wordsConsumed: 1,
                });
                i++;
                continue;
            }

            // ------- 2. Greedy N-gram longest match (English Sentence-Level only) -------
            let matched = false;
            if (language === 'en') {
                for (let n = Math.min(this.MAX_NGRAM, words.length - i); n >= 2; n--) {
                    const phrase = words.slice(i, i + n).join(' ');
                    if (dict[phrase]) {
                        tokens.push({
                            displayLabel: phrase,
                            sourceKey: phrase,
                            type: 'phrase',
                            videoUrl: `${baseUrl}/assets/${langPath}/${dict[phrase]}`,
                            wordsConsumed: n,
                        });
                        i += n;
                        matched = true;
                        break;
                    }
                }
            }
            if (matched) continue;

            // ------- 3. Single exact word match -------
            if (dict[word]) {
                tokens.push({
                    displayLabel: word,
                    sourceKey: word,
                    type: 'word',
                    videoUrl: `${baseUrl}/assets/${langPath}/${dict[word]}`,
                    wordsConsumed: 1,
                });
                i++;
                continue;
            }

            // ------- 4. Morphological decomposition (English Sentence-Level only) -------
            if (language === 'en') {
                const stem = this.stemEnglishWord(word);
                if (stem && dict[stem]) {
                    tokens.push({
                        displayLabel: word,
                        sourceKey: stem,
                        type: 'word',
                        videoUrl: `${baseUrl}/assets/${langPath}/${dict[stem]}`,
                        wordsConsumed: 1,
                    });
                    i++;
                    continue;
                }
            }

            // ------- 5. Fingerspell as last resort -------
            tokens.push({
                displayLabel: word,
                sourceKey: word,
                type: 'fingerspell',
                videoUrl: null,
                wordsConsumed: 1,
            });
            i++;
        }

        return tokens;
    }

    /**
     * Basic English morphological stemmer:
     * tries stripping common suffixes to find base form.
     */
    private stemEnglishWord(word: string): string | null {
        const rules: [RegExp, string][] = [
            [/ing$/, ''],       // running → run
            [/ed$/, ''],        // walked → walk
            [/s$/, ''],         // cats → cat
            [/ly$/, ''],        // quickly → quick
            [/er$/, ''],        // teacher → teach
            [/tion$/, ''],      // translation → translat
            [/ness$/, ''],      // happiness → happi
        ];

        for (const [pattern, replacement] of rules) {
            const stem = word.replace(pattern, replacement);
            if (stem.length >= 3 && stem !== word) {
                return stem;
            }
        }
        return null;
    }

    /**
     * Build a statistics summary from a token sequence.
     */
    buildStats(tokens: SignToken[]): {
        total: number;
        found: number;
        fingerspelled: number;
        skipped: number;
        coveragePercent: number;
    } {
        const found = tokens.filter(t => t.type === 'word' || t.type === 'phrase').length;
        const fingerspelled = tokens.filter(t => t.type === 'fingerspell').length;
        const skipped = tokens.filter(t => t.type === 'skip').length;
        const meaningful = tokens.length - skipped;
        const coveragePercent =
            meaningful > 0 ? Math.round((found / meaningful) * 100) : 0;

        return {
            total: tokens.length,
            found,
            fingerspelled,
            skipped,
            coveragePercent,
        };
    }
}
