import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Not, ILike } from 'typeorm';
import { User, UserStatus } from '../entities';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async create(userData: Partial<User>): Promise<User> {
    const user = this.usersRepository.create({
      ...userData,
      status: UserStatus.PENDING,
    });
    return this.usersRepository.save(user);
  }

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({
      order: { created_at: 'DESC' },
    });
  }

  async findById(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  async findByPhoneNumber(phoneNumber: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { phone_number: phoneNumber },
    });
  }

  async findByUsername(username: string): Promise<User | null> {
    return this.usersRepository.findOne({
      where: { username },
    });
  }

  /**
   * Search users by username, first name, last name, or phone number.
   * Excludes the calling user. Limited to 20 results.
   */
  async search(query: string, excludeUserId?: string): Promise<User[]> {
    const trimmed = (query ?? '').trim();
    if (!trimmed) return [];

    const term = `%${trimmed}%`;
    const qb = this.usersRepository
      .createQueryBuilder('user')
      .where(
        '(user.username ILIKE :term OR user.first_name ILIKE :term OR user.last_name ILIKE :term OR user.phone_number ILIKE :term)',
        { term },
      )
      .andWhere('user.status != :banned', { banned: UserStatus.BANNED })
      .orderBy('user.username', 'ASC')
      .limit(20);

    if (excludeUserId) {
      qb.andWhere('user.id != :excludeUserId', { excludeUserId });
    }
    return qb.getMany();
  }

  async update(id: string, userData: Partial<User>): Promise<User | null> {
    await this.usersRepository.update(id, userData);
    return this.findById(id);
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.usersRepository.delete(id);
    return (result.affected ?? 0) > 0;
  }

  async getDatabaseStats(): Promise<{
    totalUsers: number;
    activeUsers: number;
    pendingUsers: number;
  }> {
    const totalUsers = await this.usersRepository.count();
    const activeUsers = await this.usersRepository.count({
      where: { status: UserStatus.ACTIVE },
    });
    const pendingUsers = await this.usersRepository.count({
      where: { status: UserStatus.PENDING },
    });

    return { totalUsers, activeUsers, pendingUsers };
  }
}
