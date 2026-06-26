import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { SpeechController } from './speech.controller';
import { SpeechRecognizerService } from './speech-recognizer.service';
import { TranslateModule } from '../translate/translate.module';
import { HistoryModule } from '../history/history.module';

@Module({
  imports: [
    HttpModule,
    ConfigModule,
    TranslateModule,
    HistoryModule,
  ],
  controllers: [SpeechController],
  providers: [SpeechRecognizerService],
  exports: [SpeechRecognizerService],
})
export class SpeechModule {}

