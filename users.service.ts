import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.usersRepo.findOne({ where: { email } });
  }

  async findById(id: number): Promise<User | null> {
    return this.usersRepo.findOne({ where: { id } });
  }

  async create(name: string, email: string, passwordHash: string): Promise<User> {
    const user = this.usersRepo.create({ name, email, passwordHash });
    return this.usersRepo.save(user);
  }

  async updateProfile(userId: number, name?: string, email?: string): Promise<void> {
    const updateData: any = {};
    if (name) updateData.name = name;
    if (email) updateData.email = email;

    if (Object.keys(updateData).length > 0) {
      await this.usersRepo.update(userId, updateData);
    }
  }

  async updatePassword(userId: number, passwordHash: string): Promise<void> {
    await this.usersRepo.update(userId, { passwordHash });
  }
}
