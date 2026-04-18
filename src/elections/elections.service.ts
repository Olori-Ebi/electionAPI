import {
  Injectable, NotFoundException, BadRequestException,
  ForbiddenException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Election, ElectionStatus } from './entities/election.entity';
import { CreateElectionDto, UpdateElectionDto } from './dto/election.dto';
import { Voter, VoterRole } from '../voters/entities/voter.entity';
import { RedisService } from '../redis/redis.service';
import { ResultsService } from '../results/results.service';

@Injectable()
export class ElectionsService {
  private readonly logger = new Logger(ElectionsService.name);

  constructor(
    @InjectRepository(Election) private repo: Repository<Election>,
    private redis: RedisService,
    private results: ResultsService,
  ) {}

  async create(dto: CreateElectionDto, voter: Voter): Promise<Election> {
    const starts = new Date(dto.startsAt);
    const ends   = new Date(dto.endsAt);
    if (ends <= starts) throw new BadRequestException('endsAt must be after startsAt');

    const election = this.repo.create({
      ...dto,
      startsAt: starts,
      endsAt: ends,
      maxVotesPerBallot: dto.maxVotesPerBallot ?? 1,
      constituencies: dto.constituencies ?? [],
      createdById: voter.id,
    });
    return this.repo.save(election);
  }

  async findAll(status?: ElectionStatus): Promise<Election[]> {
    const qb = this.repo.createQueryBuilder('e')
      .leftJoinAndSelect('e.candidates', 'c')
      .where('c.status = :cs OR c.id IS NULL', { cs: 'approved' })
      .orderBy('e.startsAt', 'DESC');
    if (status) qb.andWhere('e.status = :status', { status });
    return qb.getMany();
  }

  async findOne(id: string): Promise<Election> {
    const e = await this.repo.findOne({
      where: { id },
      relations: ['candidates'],
    });
    if (!e) throw new NotFoundException(`Election ${id} not found`);
    return e;
  }

  async update(id: string, dto: UpdateElectionDto, voter: Voter): Promise<Election> {
    const e = await this.findOne(id);
    this.assertAdmin(voter);

    const safeMutate: ElectionStatus[] = [ElectionStatus.UPCOMING, ElectionStatus.SUSPENDED];
    if (dto.status && !safeMutate.includes(e.status) && dto.status !== ElectionStatus.CLOSED) {
      throw new BadRequestException(`Cannot transition from ${e.status} to ${dto.status}`);
    }

    if (dto.status === ElectionStatus.CLOSED && e.status === ElectionStatus.ACTIVE) {
      await this.redis.expireElectionKeys(id, 86400 * 7);
    }

    Object.assign(e, {
      ...(dto.title       && { title: dto.title }),
      ...(dto.description !== undefined && { description: dto.description }),
      ...(dto.status      && { status: dto.status }),
      ...(dto.startsAt    && { startsAt: new Date(dto.startsAt) }),
      ...(dto.endsAt      && { endsAt: new Date(dto.endsAt) }),
    });
    return this.repo.save(e);
  }

  async remove(id: string, voter: Voter): Promise<void> {
    this.assertAdmin(voter);
    const e = await this.findOne(id);
    if (e.status === ElectionStatus.ACTIVE) {
      throw new BadRequestException('Cannot delete an active election — suspend it first');
    }
    await this.repo.remove(e);
    await this.redis.del(this.redis.tallyKey(id));
  }

  // Called by SchedulerService every minute — auto-opens/closes based on time
  @Cron(CronExpression.EVERY_MINUTE)
  async syncStatuses() {
    const now = new Date();

    // Upcoming → Active
    const toActivate = await this.repo.find({
      where: { status: ElectionStatus.UPCOMING },
    });
    for (const e of toActivate) {
      if (e.startsAt <= now && e.endsAt > now) {
        e.status = ElectionStatus.ACTIVE;
        await this.repo.save(e);
        this.logger.log(`Election "${e.title}" auto-activated`);
      }
    }

    // Active → Closed
    const toClose = await this.repo.find({
      where: { status: ElectionStatus.ACTIVE },
    });
    for (const e of toClose) {
      if (e.endsAt <= now) {
        e.status = ElectionStatus.CLOSED;
        await this.repo.save(e);
        await this.redis.expireElectionKeys(e.id, 86400 * 7);
        this.logger.log(`Election "${e.title}" auto-closed`);
      }
    }
  }

  private assertAdmin(voter: Voter) {
    if (voter.role !== VoterRole.ADMIN) {
      throw new ForbiddenException('Admin access required');
    }
  }
}
