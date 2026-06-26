import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { TranslateService } from './translate.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { HistoryService } from '../history/history.service';
import { TranslateDto } from './translate.dto';

@Controller()
export class TranslateController {
  constructor(
    private readonly translateService: TranslateService,
    private readonly historyService: HistoryService,
  ) { }

  @Post('/translate')
  @UseGuards(JwtAuthGuard)
  async translate(@Body() dto: TranslateDto, @Req() req: any) {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const result = await this.translateService.translate(dto.text, baseUrl, dto.language || 'en');

    // Save to history (non-blocking)
    try {
      await this.historyService.addEntry(
        req.user.userId,
        dto.text,
        dto.language || 'en',
        result,
      );
    } catch (error) {
      console.error('Failed to save history:', error);
    }

    return result;
  }
}

