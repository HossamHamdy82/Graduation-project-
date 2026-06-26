import { Injectable, UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(name: string, email: string, password: string) {
    // Check if user already exists
    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await this.usersService.create(name, email, passwordHash);

    // Generate JWT token
    const payload = { sub: user.id, email: user.email, name: user.name };
    const access_token = this.jwtService.sign(payload);

    return {
      access_token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }

  async login(email: string, password: string) {
    // Find user
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Generate JWT token
    const payload = { sub: user.id, email: user.email, name: user.name };
    const access_token = this.jwtService.sign(payload);

    return {
      access_token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }

  async validateUser(userId: number) {
    return this.usersService.findById(userId);
  }

  async updateProfile(
    userId: number,
    name?: string,
    email?: string,
    currentPassword?: string,
    newPassword?: string,
  ) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // If changing password, verify current password
    if (newPassword) {
      if (!currentPassword) {
        throw new BadRequestException('Current password is required to change password');
      }

      const isPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isPasswordValid) {
        throw new UnauthorizedException('Current password is incorrect');
      }

      // Hash new password
      const saltRounds = 10;
      const newPasswordHash = await bcrypt.hash(newPassword, saltRounds);
      await this.usersService.updatePassword(userId, newPasswordHash);
    }

    // Update name and/or email
    if (name || email) {
      // Check if email is already taken by another user
      if (email && email !== user.email) {
        const existingUser = await this.usersService.findByEmail(email);
        if (existingUser && existingUser.id !== userId) {
          throw new ConflictException('Email already in use');
        }
      }

      await this.usersService.updateProfile(userId, name, email);
    }

    // Get updated user
    const updatedUser = await this.usersService.findById(userId);
    if (!updatedUser) {
      throw new UnauthorizedException('User not found after update');
    }

    // Generate new JWT token with updated info
    const payload = { sub: updatedUser.id, email: updatedUser.email, name: updatedUser.name };
    const access_token = this.jwtService.sign(payload);

    return {
      access_token,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
      },
      message: 'Profile updated successfully',
    };
  }
}
