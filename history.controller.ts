import { Controller, Get, Delete, Param, ParseIntPipe, UseGuards, Request } from '@nestjs/common';
import { HistoryService } from './history.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('history')
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getHistory(@Request() req) {
    return this.historyService.getHistory(req.user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id')
  async deleteEntry(@Request() req, @Param('id', ParseIntPipe) id: number) {
    await this.historyService.deleteEntry(req.user.userId, id);
    return { message: 'Entry deleted successfully' };
  }

  @UseGuards(JwtAuthGuard)
  @Delete()
  async clearHistory(@Request() req) {
    await this.historyService.clearHistory(req.user.userId);
    return { message: 'History cleared successfully' };
  }
}

