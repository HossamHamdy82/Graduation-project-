import { Module } from '@nestjs/common';
import { TranslateController } from './translate.controller';
import { TranslateService } from './translate.service';
import { GrammarTransformerService } from './grammar-transformer.service';
import { EgyptianGrammarService } from './egyptian-grammar.service';
import { LanguageDetectorService } from './language-detector.service';
import { SpellingCorrectionService } from './spelling-correction.service';
import { SentenceSegmenterService } from './sentence-segmenter.service';
import { LlmTransformerService } from './llm-transformer.service';
import { DictionaryLoaderService } from './services/dictionary-loader.service';
import { InputHandlerService } from './services/input-handler.service';
import { HistoryModule } from '../history/history.module';

@Module({
  imports: [HistoryModule],
  controllers: [TranslateController],
  providers: [
    TranslateService,
    GrammarTransformerService,
    EgyptianGrammarService,
    LanguageDetectorService,
    SpellingCorrectionService,
    SentenceSegmenterService,
    LlmTransformerService,
    DictionaryLoaderService,
    InputHandlerService,
  ],
  exports: [TranslateService, LanguageDetectorService, DictionaryLoaderService, InputHandlerService],
})
export class TranslateModule { }
