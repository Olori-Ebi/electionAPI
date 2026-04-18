import {
  Injectable, BadRequestException, ConflictException,
  NotFoundException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Request } from 'express';
import { Ballot } from './entities/ballot.entity';
import { BallotItem } from './entities/ballot-item.entity';
import { CastBallotDto } from './dto/ballot.dto';
import { Voter } from '../voters/entities/voter.entity';
import { Election, ElectionStatus } from '../elections/entities/election.entity';
import { Candidate, CandidateStatus } from '../candidates/entities/candidate.entity';
import { RedisService } from '../redis/redis.service';
import { ElectionGateway } from './election.gateway';

@Injectable()
export class BallotsService {
  constructor(
    @InjectRepository(Ballot)    private ballotRepo: Repository<Ballot>,
    @InjectRepository(BallotItem) private itemRepo: Repository<BallotItem>,
    @InjectRepository(Election)  private electionRepo: Repository<Election>,
    @InjectRepository(Candidate) private candidateRepo: Repository<Candidate>,
    private redis: RedisService,
    private dataSource: DataSource,
    private gateway: ElectionGateway,
  ) {}

  async castBallot(
    electionId: string,
    dto: CastBallotDto,
    voter: Voter,
    req: Request,
  ): Promise<Ballot> {
    const election = await this.electionRepo.findOne({
      where: { id: electionId },
      relations: ['candidates'],
    });
    if (!election) throw new NotFoundException('Election not found');

    // ── Guard: election must be active ──────────────────────────
    if (election.status !== ElectionStatus.ACTIVE) {
      throw new BadRequestException(`Election is ${election.status} — ballots not accepted`);
    }
    if (election.endsAt && new Date() > election.endsAt) {
      throw new BadRequestException('Election has ended');
    }

    // ── Guard: one ballot per voter per election ─────────────────
    const existing = await this.ballotRepo.findOne({
      where: { voterId: voter.id, electionId },
    });
    if (existing) throw new ConflictException('You have already cast a ballot in this election');

    // ── Guard: selection count ───────────────────────────────────
    const { selections } = dto;
    if (selections.length > election.maxVotesPerBallot) {
      throw new BadRequestException(
        `This election allows at most ${election.maxVotesPerBallot} selection(s)`,
      );
    }

    // ── Guard: no duplicate candidate selections ─────────────────
    const selectedIds = selections.map((s) => s.candidateId);
    if (new Set(selectedIds).size !== selectedIds.length) {
      throw new BadRequestException('Duplicate candidate selections are not allowed');
    }

    // ── Guard: validate each candidate ──────────────────────────
    for (const sel of selections) {
      const candidate = await this.candidateRepo.findOne({
        where: { id: sel.candidateId, electionId },
      });
      if (!candidate) {
        throw new NotFoundException(`Candidate ${sel.candidateId} not found in this election`);
      }
      if (candidate.status !== CandidateStatus.APPROVED) {
        throw new BadRequestException(`Candidate ${candidate.fullName} is not approved`);
      }
      if (election.requireConstituencyMatch && voter.constituency) {
        if (candidate.constituency && candidate.constituency !== voter.constituency) {
          throw new ForbiddenException(
            `Candidate ${candidate.fullName} is not in your constituency (${voter.constituency})`,
          );
        }
      }
    }

    // ── Persist ballot + items in a transaction ──────────────────
    const ballot = await this.dataSource.transaction(async (em) => {
      const b = em.create(Ballot, {
        voterId: voter.id,
        electionId,
        constituency: voter.constituency,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        items: selections.map((s) =>
          em.create(BallotItem, {
            candidateId: s.candidateId,
            preference: s.preference,
          }),
        ),
      });
      return em.save(b);
    });

    // ── Update Redis counters (non-blocking) ────────────────────
    for (const sel of selections) {
      await this.redis.incrementTally(electionId, sel.candidateId);
      if (voter.constituency) {
        await this.redis.incrementConstituencyTally(
          electionId, voter.constituency, sel.candidateId,
        );
      }
    }
    const turnout = await this.redis.incrementTurnout(electionId);
    const tally   = await this.redis.getTally(electionId);

    // ── Broadcast live update via WebSocket ─────────────────────
    this.gateway.broadcastTallyUpdate(electionId, tally, turnout);

    return ballot;
  }

  async getMyBallot(electionId: string, voter: Voter): Promise<Ballot | null> {
    return this.ballotRepo.findOne({
      where: { voterId: voter.id, electionId },
      relations: ['items'],
    });
  }

  // Admin-only: full ballot list for audit
  async listBallots(electionId: string): Promise<Ballot[]> {
    return this.ballotRepo.find({
      where: { electionId },
      relations: ['items'],
      order: { castedAt: 'DESC' },
    });
  }
}
