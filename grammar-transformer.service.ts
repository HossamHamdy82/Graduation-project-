import { Injectable } from '@nestjs/common';
import nlp from 'compromise';

export interface GrammarTransformResult {
  originalText: string;
  transformedText: string;
  tokens: string[];
  removedWords: string[];
  grammarNotes: string[];
  reordered: boolean;
}

@Injectable()
export class GrammarTransformerService {
  
  /**
   * Transform English text to ASL (American Sign Language) grammar structure
   * utilizing the compromise NLP library for accurate POS tagging and morphology.
   */
  transformEnglishToASL(text: string): GrammarTransformResult {
    const original = text;
    const grammarNotes: string[] = [];
    
    // Parse the text using compromise NLP
    let doc = nlp(text);
    
    // 1. Simplify Negations to "NOT"
    const negations = doc.match('(do not|dont|does not|doesnt|did not|didnt|will not|wont|would not|wouldnt|cannot|cant|can not|could not|couldnt|should not|shouldnt|must not|mustnt|have not|havent|has not|hasnt|had not|hadnt|is not|isnt|are not|arent|am not|was not|wasnt|were not|werent)');
    if (negations.found) {
      negations.replaceWith('NOT');
      grammarNotes.push('Simplified negations to NOT');
    }
    
    // 2. Convert verbs to their base infinitive form (no -ed, -ing, -s)
    if (doc.verbs().found) {
      doc.verbs().toInfinitive();
      grammarNotes.push('Converted verbs to base infinitive form');
    }
    
    // 3. Convert plural nouns to singular
    if (doc.nouns().isPlural().found) {
      doc.nouns().toSingular();
      grammarNotes.push('Converted plural nouns to singular');
    }
    
    // 4. Remove articles (a, an, the)
    if (doc.has('(a|an|the)')) {
      doc.remove('(a|an|the)');
      grammarNotes.push('Removed articles (a, an, the)');
    }
    
    // 5. Remove "to be" copula verbs
    if (doc.has('(is|are|am|was|were|be|been|being)')) {
      doc.remove('(is|are|am|was|were|be|been|being)');
      grammarNotes.push('Removed "to be" verbs');
    }
    
    // 6. Remove auxiliary verbs
    if (doc.has('(will|would|shall|should|can|could|may|might|must|do|does|did|have|has|had)')) {
      doc.remove('(will|would|shall|should|can|could|may|might|must|do|does|did|have|has|had)');
      grammarNotes.push('Removed auxiliary verbs');
    }
    
    // 7. Adjective Placement: "Adjective Noun" -> "Noun Adjective"
    let adjectivesMoved = false;
    // Look for patterns of adjectives followed by nouns
    const adjNouns = doc.match('#Adjective+ #Noun+');
    adjNouns.forEach(m => {
      const adjs = m.match('#Adjective').text();
      const nouns = m.match('#Noun').text();
      if (adjs && nouns) {
        m.replaceWith(`${nouns} ${adjs}`);
        adjectivesMoved = true;
      }
    });
    if (adjectivesMoved) {
      grammarNotes.push('Reordered Adjective-Noun to Noun-Adjective');
    }
    
    // 8. Wh-Questions to the end
    let whWordText = '';
    const whWords = doc.match('(who|what|where|why|when|how)');
    if (whWords.found && text.includes('?')) {
      whWordText = whWords.text();
      doc.remove('(who|what|where|why|when|how)');
      grammarNotes.push('Moved Wh-question word to the end');
    }
    
    // 9. Time markers to the front
    let timeText = '';
    const timeWords = doc.match('(#Date|#Time|yesterday|today|tomorrow|now|later|morning|afternoon|evening|night|past|future|before|after|soon)');
    if (timeWords.found) {
      timeText = timeWords.text();
      doc.remove('(#Date|#Time|yesterday|today|tomorrow|now|later|morning|afternoon|evening|night|past|future|before|after|soon)');
      grammarNotes.push('Moved time markers to the front');
    }
    
    // Assemble final string
    let finalString = doc.text().trim();
    
    if (whWordText) {
      finalString = `${finalString} ${whWordText}`;
    }
    
    if (timeText) {
      finalString = `${timeText} ${finalString}`;
    }
    
    // Clean up multiple spaces and punctuation
    finalString = finalString.replace(/[.,!?]/g, '').replace(/\s+/g, ' ').trim().toUpperCase();
    
    const tokens = finalString.toLowerCase().split(/\s+/).filter(t => t.length > 0);
    
    return {
      originalText: original,
      transformedText: finalString,
      tokens,
      removedWords: [],
      grammarNotes,
      reordered: original.toLowerCase() !== finalString.toLowerCase(),
    };
  }
}
