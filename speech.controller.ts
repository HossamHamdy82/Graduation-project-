import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
  Req,
  BadRequestException,
  Body,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import FormData = require('form-data');
import { TranslateService } from '../translate/translate.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { HistoryService } from '../history/history.service';
import { SpeechToSignDto } from './speech.dto';

@Controller()
export class SpeechController {
  private readonly asrUrl: string;

  constructor(
    private readonly http: HttpService,
    private readonly translateService: TranslateService,
    private readonly historyService: HistoryService,
    private readonly configService: ConfigService,
  ) {
    this.asrUrl = this.configService.get<string>('ASR_URL', 'http://127.0.0.1:8000/asr');
  }

  @Post('/speech-to-sign')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FileInterceptor('audio'))
  async speechToSign(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: SpeechToSignDto,
    @Req() req: any,
  ) {
    if (!file) throw new BadRequestException('audio file is required');

    const form = new FormData();
    form.append('audio', file.buffer, {
      filename: file.originalname || 'audio.wav',
      contentType: file.mimetype || 'audio/wav',
    });

    if (dto.language === 'ar') {
      form.append('language', 'ar');
    }

    const asrResp = await firstValueFrom(
      this.http.post(this.asrUrl, form, { headers: form.getHeaders() }),
    );

    const transcript: string = (asrResp.data?.text || '').trim();
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const translated = this.translateService.translate(transcript, baseUrl, dto.language || 'en');

    const result = { transcript, ...translated };

    // Save to history (non-blocking)
    try {
      await this.historyService.addEntry(
        req.user.userId,
        transcript,
        dto.language || 'en',
        translated,
      );
    } catch (error) {
      console.error('Failed to save history:', error);
    }

    return result;
  }
}

