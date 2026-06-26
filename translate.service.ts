import { Injectable } from '@nestjs/common';
import { GrammarTransformerService } from './grammar-transformer.service';
import { EgyptianGrammarService } from './egyptian-grammar.service';
import { SpellingCorrectionService } from './spelling-correction.service';
import { SentenceSegmenterService, SignToken } from './sentence-segmenter.service';
import { LlmTransformerService } from './llm-transformer.service';
import * as fs from 'fs';
import * as path from 'path';

@Injectable()
export class TranslateService {
  private dicts: Record<string, Record<string, string>> = {};

  constructor(
    private readonly grammarTransformer: GrammarTransformerService,
    private readonly egyptianGrammar: EgyptianGrammarService,
    private readonly spellingCorrector: SpellingCorrectionService,
    private readonly segmenter: SentenceSegmenterService,
    private readonly llm: LlmTransformerService,
  ) {
    // Load English dictionary (WLASL - 2,000 words)
    const enDictPath = path.join(process.cwd(), 'english_dictionary.json');
    this.dicts['en'] = JSON.parse(
      fs.readFileSync(enDictPath, 'utf8'),
    ) as Record<string, string>;

    // Load Arabic dictionary (88 words)
    const arDictPath = path.join(process.cwd(), 'arabic_dictionary.json');
    this.dicts['ar'] = {};

    if (fs.existsSync(arDictPath)) {
      const rawArDict: Record<string, string> = JSON.parse(
        fs.readFileSync(arDictPath, 'utf8'),
      );
      for (const [key, value] of Object.entries(rawArDict)) {
        const normalizedKey = this.normalizeArabicText(key.replace(/_/g, ' '));
        this.dicts['ar'][normalizedKey] = value;
      }
    } else {
      console.error('Arabic dictionary not found at:', arDictPath);
    }
  }

  async translate(text: string, baseUrl: string, language: string = 'en') {
    const dict = this.dicts[language] || this.dicts['en'];
    const langPath = language === 'ar' ? 'ar' : 'en';

    // ── Step 1: Spelling Correction ─────────────────────────────────────────
    const dictionaryKeys = Object.keys(dict);
    const spellingResult = this.spellingCorrector.correctText(
      text,
      dictionaryKeys,
    );
    const correctedText = spellingResult.correctedText;

    let signSequence: SignToken[] = [];
    let grammarResult: { transformedText: string; grammarNotes: string[]; removedWords?: string[]; removedParticles?: string[] } | undefined;
    let normalized = correctedText;
    let words: string[] = [];

    // ── Step 2: Try LLM True Semantic Context Pipeline first ───────────────
    let llmSuccess = false;
    if (this.llm.isConfigured()) {
      try {
        const llmTokens = await this.llm.transformContext(correctedText, language, dictionaryKeys);

        signSequence = llmTokens.map((tokenStr) => {
          if (tokenStr.startsWith('FGN:')) {
            const wordToSpell = tokenStr.replace('FGN:', '');
            return {
              displayLabel: wordToSpell,
              sourceKey: wordToSpell,
              type: 'fingerspell',
              videoUrl: null,
              wordsConsumed: 1,
            };
          }
          return {
            displayLabel: tokenStr,
            sourceKey: tokenStr,
            type: dict[tokenStr] ? (tokenStr.includes(' ') ? 'phrase' : 'word') : 'skip',
            videoUrl: dict[tokenStr] ? `${baseUrl}/assets/${langPath}/${dict[tokenStr]}` : null,
            wordsConsumed: tokenStr.split(' ').length,
          };
        });

        words = llmTokens;
        llmSuccess = true;
      } catch (e) {
        console.error('LLM Translation failed, falling back to local NLP engine:', e.message);
      }
    }

    // ── Step 3: Local NLP Fallback (If LLM is missing or failed) ────────────
    if (!llmSuccess) {
      if (language === 'en') {
        grammarResult = this.grammarTransformer.transformEnglishToASL(correctedText);
        normalized = grammarResult.transformedText
          .toLowerCase()
          .replace(/[^\w\s']/g, '')
          .trim();
      } else if (language === 'ar') {
        // Strictly Word-Level for Arabic: No grammar restructuring.
        normalized = this.normalizeArabicText(correctedText);
      } else {
        normalized = correctedText
          .toLowerCase()
          .replace(/[^\w\s']/g, '')
          .trim();
      }

      words = normalized
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length > 0);

      signSequence = this.segmenter.segment(
        words,
        dict,
        baseUrl,
        langPath,
        language,
      );
    }

    // ── Step 4: Build Stats & backward-compat arrays ─────────────────────────
    const stats = this.segmenter.buildStats(signSequence);

    // Backward-compatible flat arrays (for history / legacy consumers)
    const assets = signSequence
      .filter((t) => t.videoUrl !== null)
      .map((t) => t.videoUrl as string);

    const unknown = signSequence
      .filter((t) => t.type === 'fingerspell')
      .map((t) => t.displayLabel);

    return {
      // ── Core fields ───────────────────────────────────────────────
      originalText: text,
      spellingCorrections: spellingResult.corrections,
      grammarTransformed: grammarResult?.transformedText || correctedText,
      normalizedText: normalized,
      grammarNotes: grammarResult?.grammarNotes || [],
      removedWords:
        grammarResult?.removedWords ||
        grammarResult?.removedParticles ||
        [],

      // ── Sentence-level sign sequence ──────────────────────────────
      signSequence,   // full rich token array
      stats,          // coverage statistics

      // ── Backward-compatible ───────────────────────────────────────
      tokens: words,
      assets,         // flat URL list (kept for history service)
      unknown,        // words that could not be resolved
    };
  }

  private normalizeArabicText(text: string): string {
    // Remove Arabic diacritics (Tashkeel) only
    const diacritics = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
    let normalized = text.replace(diacritics, '');

    // Basic cleanup: remove non-Arabic characters except spaces
    normalized = normalized.replace(/[^\u0600-\u06FF\s]/g, '').trim();

    return normalized;
  }
}
