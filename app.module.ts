import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import * as path from 'path';
import { TranslateModule } from './translate/translate.module';
import { SpeechModule } from './speech/speech.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { HistoryModule } from './history/history.module';
import { Sl2tModule } from './sl2t/sl2t.module';
import { User } from './users/user.entity';
import { HistoryEntry } from './history/history.entity';

@Module({
  imports: [
    // Load .env globally first
    ConfigModule.forRoot({ isGlobal: true }),

    // Rate limiting: max 60 requests per minute globally
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'better-sqlite3',
        database: path.join(process.cwd(), 'signbridge.db'),
        entities: [User, HistoryEntry],
        // Only auto-sync schema in development
        synchronize: config.get('NODE_ENV') !== 'production',
      }),
    }),

    AuthModule,
    UsersModule,
    HistoryModule,
    TranslateModule,
    SpeechModule,
    Sl2tModule,
  ],
  providers: [
    // Apply rate limiting globally
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule { }


