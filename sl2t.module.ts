import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { Sl2tController } from './sl2t.controller';
import { Sl2tService } from './sl2t.service';
import { HistoryModule } from '../history/history.module';

@Module({
    imports: [HttpModule, ConfigModule, HistoryModule],
    controllers: [Sl2tController],
    providers: [Sl2tService],
})
export class Sl2tModule { }
