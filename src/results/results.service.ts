import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ballot } from '../ballots/entities/ballot.entity';
import { BallotItem } from '../ballots/entities/ballot-item.entity';
import { Candidate, CandidateStatus } from '../candidates/entities/candidate.entity';
import { Election, ElectionStatus } from '../elections/entities/election.entity';
import { RedisService } from '../redis/redis.service';

export interface CandidateResult {
  candidateId: string;
  fullName: string;
  party: string | null;
  constituency: string | null;
  votes: number;
  percentage: number;
  isWinner: boolean;
}

export interface ConstituencyResult {
  constituency: string;
  totalVotes: number;
  candidates: CandidateResult[];
  winner: CandidateResult | null;
}

export interface ElectionResults {
  electionId: string;
  title: string;
  status: ElectionStatus;
  totalBallots: number;
  totalVotes: number;
  turnoutRate: number | null;
  overall: CandidateResult[];
  byConstituency: ConstituencyResult[];
  votesOverTime: Array<{ hour: string; count: number }>;
  isCertified: boolean;
}

@Injectable()
export class ResultsService {
  constructor(
    @InjectRepository(Ballot)      private ballotRepo: Repository<Ballot>,
    @InjectRepository(BallotItem)  private itemRepo: Repository<BallotItem>,
    @InjectRepository(Candidate)  private candidateRepo: Repository<Candidate>,
    @InjectRepository(Election)    private electionRepo: Repository<Election>,
    private redis: RedisService,
  ) {}

  async getResults(electionId: string): Promise<ElectionResults> {
    const election = await this.electionRepo.findOne({
      where: { id: electionId },
      relations: ['candidates'],
    });
    if (!election) throw new NotFoundException(`Election ${electionId} not found`);

    const approvedCandidates = election.candidates.filter(
      (c) => c.status === CandidateStatus.APPROVED,
    );

    // ── Total ballots cast ──────────────────────────────────────
    const totalBallots = await this.ballotRepo.count({ where: { electionId } });

    // ── Live tally from Redis (fall back to DB on miss) ─────────
    let tally = await this.redis.getTally(electionId);
    if (Object.keys(tally).length === 0) {
      tally = await this.tallyfromDb(electionId);
      if (Object.keys(tally).length > 0) {
        await this.redis.seedTally(electionId, tally);
      }
    }

    const totalVotes = Object.values(tally).reduce((a, b) => a + b, 0);

    // ── Overall results ─────────────────────────────────────────
    const overall = this.buildCandidateResults(
      approvedCandidates, tally, totalVotes, election.maxVotesPerBallot,
    );

    // ── By constituency ──────────────────────────────────────────
    const byConstituency: ConstituencyResult[] = [];
    for (const constituency of election.constituencies) {
      const constTally = await this.redis.getConstituencyTally(electionId, constituency);
      const constVotes = Object.values(constTally).reduce((a, b) => a + b, 0);
      const constCandidates = approvedCandidates.filter(
        (c) => !c.constituency || c.constituency === constituency,
      );
      const results = this.buildCandidateResults(constCandidates, constTally, constVotes, 1);
      byConstituency.push({
        constituency,
        totalVotes: constVotes,
        candidates: results,
        winner: results.find((r) => r.isWinner) ?? null,
      });
    }

    // ── Votes over time (last 24 h, hourly) ──────────────────────
    const votesOverTime = await this.itemRepo
      .createQueryBuilder('bi')
      .innerJoin('bi.ballot', 'b')
      .select("date_trunc('hour', b.castedAt)", 'hour')
      .addSelect('COUNT(*)', 'count')
      .where('b.electionId = :electionId', { electionId })
      .andWhere("b.castedAt > NOW() - INTERVAL '24 hours'")
      .groupBy("date_trunc('hour', b.castedAt)")
      .orderBy('hour', 'ASC')
      .getRawMany();

    const turnout = await this.redis.getTurnout(electionId);

    return {
      electionId,
      title: election.title,
      status: election.status,
      totalBallots,
      totalVotes,
      turnoutRate: turnout > 0 ? Math.round((totalBallots / turnout) * 100) : null,
      overall,
      byConstituency,
      votesOverTime: votesOverTime.map((r) => ({
        hour: r.hour,
        count: parseInt(r.count, 10),
      })),
      isCertified: election.status === ElectionStatus.CERTIFIED,
    };
  }

  async getLiveTally(electionId: string): Promise<Record<string, number>> {
    const tally = await this.redis.getTally(electionId);
    if (Object.keys(tally).length > 0) return tally;
    return this.tallyfromDb(electionId);
  }

  private buildCandidateResults(
    candidates: Candidate[],
    tally: Record<string, number>,
    totalVotes: number,
    maxWinners: number,
  ): CandidateResult[] {
    const results: CandidateResult[] = candidates.map((c) => ({
      candidateId: c.id,
      fullName: c.fullName,
      party: c.party ?? null,
      constituency: c.constituency ?? null,
      votes: tally[c.id] ?? 0,
      percentage: totalVotes > 0
        ? Math.round(((tally[c.id] ?? 0) / totalVotes) * 1000) / 10
        : 0,
      isWinner: false,
    }));

    results.sort((a, b) => b.votes - a.votes);

    // Mark winners — top N by vote count (N = maxVotesPerBallot for multi-seat)
    const winnerCount = Math.min(maxWinners, results.length);
    for (let i = 0; i < winnerCount; i++) {
      if (results[i].votes > 0) results[i].isWinner = true;
    }

    return results;
  }

  private async tallyfromDb(electionId: string): Promise<Record<string, number>> {
    const rows = await this.itemRepo
      .createQueryBuilder('bi')
      .innerJoin('bi.ballot', 'b')
      .select('bi.candidateId', 'candidateId')
      .addSelect('COUNT(*)', 'count')
      .where('b.electionId = :electionId', { electionId })
      .groupBy('bi.candidateId')
      .getRawMany();

    const out: Record<string, number> = {};
    rows.forEach((r) => (out[r.candidateId] = parseInt(r.count, 10)));
    return out;
  }
}
