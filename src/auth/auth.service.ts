import {
  Injectable, ConflictException, UnauthorizedException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Voter } from '../voters/entities/voter.entity';
import { RegisterDto, LoginDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Voter) private voterRepo: Repository<Voter>,
    private jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const exists = await this.voterRepo.findOne({ where: { email: dto.email } });
    if (exists) throw new ConflictException('Email already registered');

    const idExists = await this.voterRepo.findOne({
      where: { nationalId: await bcrypt.hash(dto.nationalId, 10) },
    });
    // We'll do a raw check instead since hash is non-deterministic:
    const allIds = await this.voterRepo.find({ select: ['nationalId'] });
    for (const v of allIds) {
      if (await bcrypt.compare(dto.nationalId, v.nationalId)) {
        throw new ConflictException('National ID already registered');
      }
    }

    const voter = this.voterRepo.create({
      email: dto.email,
      fullName: dto.fullName,
      nationalId: await bcrypt.hash(dto.nationalId, 10),
      password: await bcrypt.hash(dto.password, 12),
      constituency: dto.constituency,
      role: dto.role,
    });
    await this.voterRepo.save(voter);
    return this.tokenResponse(voter);
  }

  async login(dto: LoginDto) {
    const voter = await this.voterRepo.findOne({ where: { email: dto.email } });
    if (!voter) throw new UnauthorizedException('Invalid credentials');
    if (!voter.isActive) throw new ForbiddenException('Account suspended');

    const ok = await bcrypt.compare(dto.password, voter.password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    return this.tokenResponse(voter);
  }

  async findById(id: string): Promise<Voter | null> {
    return this.voterRepo.findOne({ where: { id } });
  }

  private tokenResponse(voter: Voter) {
    const token = this.jwt.sign({ sub: voter.id, email: voter.email, role: voter.role });
    return {
      accessToken: token,
      voter: {
        id: voter.id,
        email: voter.email,
        fullName: voter.fullName,
        role: voter.role,
        constituency: voter.constituency,
      },
    };
  }
}
