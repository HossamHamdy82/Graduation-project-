import { Injectable } from '@nestjs/common';

export interface EgSLTransformResult {
  originalText: string;
  transformedText: string;
  tokens: string[];
  removedParticles: string[];
  grammarNotes: string[];
  reordered: boolean;
}

@Injectable()
export class EgyptianGrammarService {

  /**
   * Transform Egyptian Arabic to Egyptian Sign Language (EgSL) grammar structure.
   */
  transformToEgSL(text: string): EgSLTransformResult {
    const original = text;
    let transformed = text;
    const removedParticles: string[] = [];
    const grammarNotes: string[] = [];

    // 1. Remove definite article (ال)
    transformed = this.removeDefiniteArticle(transformed, removedParticles, grammarNotes);

    // 2. Remove present tense marker (ب)
    transformed = this.removePresentMarker(transformed, removedParticles, grammarNotes);

    // 3. Remove future marker (ح / حا / هـ)
    transformed = this.removeFutureMarker(transformed, removedParticles, grammarNotes);

    // 4. Remove existential "في" (there is/are)
    transformed = this.removeExistentialFi(transformed, removedParticles, grammarNotes);

    // 5. Simplify Possessive & Plural Suffixes
    transformed = this.normalizeSuffixes(transformed, grammarNotes);

    // 6. Handle time markers (move to front)
    transformed = this.moveTimeToFront(transformed, grammarNotes);

    // 7. Transform negation (move to end, convert to "لا")
    transformed = this.transformNegation(transformed, grammarNotes);

    // 8. Transform questions (move wh-words to end)
    transformed = this.transformQuestions(transformed, grammarNotes);

    // 9. Convert VSO to Topic-Comment (SOV)
    transformed = this.convertVSOtoTopicComment(transformed, grammarNotes);

    // Cleanup multiple spaces
    transformed = transformed.replace(/\s+/g, ' ').trim();
    const tokens = transformed.split(/\s+/).filter(t => t.length > 0);

    return {
      originalText: original,
      transformedText: transformed,
      tokens,
      removedParticles,
      grammarNotes,
      reordered: original !== transformed,
    };
  }

  private removeDefiniteArticle(text: string, removed: string[], notes: string[]): string {
    const articlePattern = /\bال/g;
    const matches = text.match(articlePattern);

    if (matches && matches.length > 0) {
      removed.push(...matches);
      notes.push(`Removed ${matches.length} definite article(s) "ال"`);
      return text.replace(articlePattern, '');
    }
    return text;
  }

  private removePresentMarker(text: string, removed: string[], notes: string[]): string {
    const pattern = /\bب(?=[أ-ي]{3,})/g; // 'ب' followed by at least 3 letters
    const matches = text.match(pattern);

    if (matches && matches.length > 0) {
      removed.push(...matches);
      notes.push(`Removed ${matches.length} present tense marker(s) "ب"`);
      return text.replace(pattern, '');
    }
    return text;
  }

  private removeFutureMarker(text: string, removed: string[], notes: string[]): string {
    const patterns = [/\bح(?=[أ-ي]{3,})/g, /\bحا(?=[أ-ي]{2,})/g, /\bهـ(?=[أ-ي]{2,})/g];
    let result = text;
    let count = 0;

    patterns.forEach(pattern => {
      const matches = text.match(pattern);
      if (matches) {
        removed.push(...matches);
        result = result.replace(pattern, '');
        count += matches.length;
      }
    });

    if (count > 0) {
      notes.push(`Removed ${count} future marker(s)`);
    }
    return result;
  }

  private normalizeSuffixes(text: string, notes: string[]): string {
    let result = text;
    let changed = false;

    // Plurals: Remove "ين", "ون", "ات" from the end of words > 4 chars
    const pluralPattern = /\b([أ-ي]{3,})(ين|ون|ات)\b/g;
    if (pluralPattern.test(result)) {
      result = result.replace(pluralPattern, '$1');
      changed = true;
      notes.push('Stripped plural suffixes');
    }

    // Possessives: "ي" (my), "ك" (your), "ه" (his), "ها" (hers), "نا" (ours)
    const possessivePattern = /\b([أ-ي]{3,})(ي|ك|ه|ها|نا)\b/g;
    if (possessivePattern.test(result)) {
      result = result.replace(possessivePattern, '$1');
      changed = true;
      notes.push('Stripped possessive suffixes');
    }

    return result;
  }

  private moveTimeToFront(text: string, notes: string[]): string {
    const timeWords = [
      'امبارح', 'إمبارح', 'أمس',
      'بكرة', 'بكره', 'غدا',
      'النهارده', 'النهاردة', 'اليوم',
      'دلوقتي', 'دلوقت', 'الآن',
      'صبح', 'صباح',
      'ضهر', 'ظهر',
      'مغرب', 'عشاء',
      'ليل', 'مساء',
      'اسبوع', 'أسبوع',
      'شهر',
      'سنة'
    ];

    const words = text.split(/\s+/);
    const timeIndices: number[] = [];
    const timeTokens: string[] = [];

    words.forEach((word, index) => {
      if (timeWords.some(t => word.includes(t))) {
        timeIndices.push(index);
        timeTokens.push(word);
      }
    });

    if (timeTokens.length === 0) return text;

    notes.push(`Moved time marker(s) to front: ${timeTokens.join(', ')}`);
    const filteredWords = words.filter((_, index) => !timeIndices.includes(index));

    return [...timeTokens, ...filteredWords].join(' ');
  }

  private transformNegation(text: string, notes: string[]): string {
    let result = text;
    let transformed = false;

    // Pattern 1: مش
    if (result.includes('مش')) {
      notes.push('Converted "مش" negation to end position "لا"');
      result = result.replace(/\bمش\b/g, '');
      result = result.trim() + ' لا';
      transformed = true;
    }

    // Pattern 2: ما...ش — test and replace both on `result` (not original `text`)
    const maShPattern = /\bما\s*([أ-ي]+)\s*ش\b/g;
    if (maShPattern.test(result)) {
      notes.push('Converted "ما...ش" negation to end position "لا"');
      result = result.replace(/\bما\s*([أ-ي]+)\s*ش\b/g, '$1'); // Keep verb, drop ما and ش
      if (!transformed) {
        result = result.trim() + ' لا';
      }
      transformed = true;
    }

    return result;
  }

  private transformQuestions(text: string, notes: string[]): string {
    const questionWords = [
      'إيه', 'ايه', 'ماذا', 'ما',
      'فين', 'أين',
      'امتى', 'إمتى', 'متى',
      'ازاي', 'إزاي', 'كيف',
      'ليه', 'لية', 'لماذا',
      'مين', 'من'
    ];

    const words = text.replace(/[؟?]/g, '').split(/\s+/);
    let questionWord: string | null = null;
    let questionIndex = -1;

    words.forEach((word, index) => {
      if (questionWords.includes(word)) {
        questionWord = word;
        questionIndex = index;
      }
    });

    if (questionWord && questionIndex !== -1 && questionIndex !== words.length - 1) {
      notes.push(`Moved question word "${questionWord}" to end`);
      const filteredWords = words.filter((_, index) => index !== questionIndex);
      return [...filteredWords, questionWord].join(' ');
    }

    return text.replace(/[؟?]/g, '');
  }

  private convertVSOtoTopicComment(text: string, notes: string[]): string {
    const words = text.split(/\s+/);
    if (words.length < 2) return text;

    // Common Arabic verbs
    const commonVerbs = [
      'روح', 'رحت', 'راح', 'يذهب',
      'كل', 'أكل', 'اكل', 'كلت', 'يأكل',
      'شرب', 'شربت', 'يشرب',
      'شاف', 'شفت', 'شوف', 'يرى',
      'سمع', 'سمعت', 'يسمع',
      'عمل', 'عملت', 'يفعل',
      'قال', 'قلت', 'يقول',
      'كتب', 'كتبت', 'يكتب',
      'قرا', 'قرأ', 'قريت', 'يقرأ',
      'لعب', 'لعبت', 'يلعب',
      'جري', 'جرى', 'يجري',
      'نام', 'نمت', 'ينام',
      'حب', 'حبيت', 'يحب',
      'عايز', 'عايزة', 'يريد', 'أريد',
      'قدر', 'ممكن', 'يستطيع'
    ];

    const firstWord = words[0];
    const isVerb = commonVerbs.some(v => firstWord === v || firstWord.includes(v));

    if (isVerb && words.length >= 2) {
      notes.push('Converted VSO (Verb-Subject-Object) to SOV (Subject-Object-Verb)');
      const verb = words[0];
      const rest = words.slice(1);
      return [...rest, verb].join(' ');
    }

    return text;
  }

  private removeExistentialFi(text: string, removed: string[], notes: string[]): string {
    const fiPattern = /\bفي\b/g;
    const matches = text.match(fiPattern);

    if (matches && matches.length > 0) {
      removed.push(...matches);
      notes.push(`Removed ${matches.length} existential "في"`);
      return text.replace(fiPattern, '');
    }
    return text;
  }
}
