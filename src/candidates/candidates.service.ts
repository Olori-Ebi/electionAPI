import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Candidate, CandidateStatus } from './entities/candidate.entity';
import { CreateCandidateDto, UpdateCandidateDto } from './dto/candidate.dto';
import { Election, ElectionStatus } from '../elections/entities/election.entity';
import { Voter, VoterRole } from '../voters/entities/voter.entity';

@Injectable()
export class CandidatesService {
  constructor(
    @InjectRepository(Candidate) private repo: Repository<Candidate>,
    @InjectRepository(Election) private electionRepo: Repository<Election>,
  ) {}

  async create(electionId: string, dto: CreateCandidateDto, voter: Voter): Promise<Candidate> {
    this.assertAdmin(voter);
    const election = await this.findElection(electionId);

    if (election.status === ElectionStatus.CLOSED || election.status === ElectionStatus.CERTIFIED) {
      throw new BadRequestException('Cannot add candidates to a closed election');
    }

    if (dto.constituency && !election.constituencies.includes(dto.constituency)) {
      throw new BadRequestException(
        `Constituency "${dto.constituency}" not in this election. Valid: ${election.constituencies.join(', ')}`,
      );
    }

    const candidate = this.repo.create({ ...dto, electionId });
    return this.repo.save(candidate);
  }

  async findAll(electionId: string): Promise<Candidate[]> {
    await this.findElection(electionId);
    return this.repo.find({
      where: { electionId },
      order: { ballotPosition: 'ASC', createdAt: 'ASC' },
    });
  }

  async findOne(electionId: string, id: string): Promise<Candidate> {
    const c = await this.repo.findOne({ where: { id, electionId } });
    if (!c) throw new NotFoundException(`Candidate ${id} not found in election ${electionId}`);
    return c;
  }

  async update(
    electionId: string, id: string, dto: UpdateCandidateDto, voter: Voter,
  ): Promise<Candidate> {
    this.assertAdmin(voter);
    const c = await this.findOne(electionId, id);
    Object.assign(c, dto);
    return this.repo.save(c);
  }

  async remove(electionId: string, id: string, voter: Voter): Promise<void> {
    this.assertAdmin(voter);
    const election = await this.findElection(electionId);
    if (election.status === ElectionStatus.ACTIVE) {
      throw new BadRequestException('Cannot remove candidates from an active election');
    }
    const c = await this.findOne(electionId, id);
    await this.repo.remove(c);
  }

  private async findElection(id: string): Promise<Election> {
    const e = await this.electionRepo.findOne({ where: { id } });
    if (!e) throw new NotFoundException(`Election ${id} not found`);
    return e;
  }

  private assertAdmin(voter: Voter) {
    if (voter.role !== VoterRole.ADMIN) throw new ForbiddenException('Admin access required');
  }
}
