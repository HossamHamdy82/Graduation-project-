import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { HistoryEntry } from './history.entity';

@Injectable()
export class HistoryService {
  constructor(
    @InjectRepository(HistoryEntry)
    private readonly historyRepo: Repository<HistoryEntry>,
  ) {}

  async getHistory(userId: number): Promise<HistoryEntry[]> {
    return this.historyRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async addEntry(
    userId: number,
    inputText: string,
    language: string,
    result: any,
  ): Promise<HistoryEntry> {
    const entry = this.historyRepo.create({
      userId,
      inputText,
      language,
      result,
    });
    return this.historyRepo.save(entry);
  }

  async deleteEntry(userId: number, entryId: number): Promise<void> {
    const entry = await this.historyRepo.findOne({ where: { id: entryId } });
    if (!entry) {
      throw new NotFoundException('History entry not found');
    }
    if (entry.userId !== userId) {
      throw new ForbiddenException('You cannot delete this entry');
    }
    await this.historyRepo.delete(entryId);
  }

  async clearHistory(userId: number): Promise<void> {
    await this.historyRepo.delete({ userId });
  }
}

