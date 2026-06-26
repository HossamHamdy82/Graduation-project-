import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('history')
export class HistoryEntry {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  userId: number;

  @ManyToOne(() => User, (user) => user.history)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  inputText: string;

  @Column()
  language: string;

  @Column('simple-json')
  result: {
    normalizedText: string;
    tokens: string[];
    assets: string[];
    unknown: string[];
  };

  @CreateDateColumn()
  createdAt: Date;
}
