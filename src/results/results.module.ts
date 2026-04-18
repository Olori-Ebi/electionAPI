import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResultsService } from './results.service';
import { ResultsController } from './results.controller';
import { Ballot } from '../ballots/entities/ballot.entity';
import { BallotItem } from '../ballots/entities/ballot-item.entity';
import { Candidate } from '../candidates/entities/candidate.entity';
import { Election } from '../elections/entities/election.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Ballot, BallotItem, Candidate, Election])],
  providers: [ResultsService],
  controllers: [ResultsController],
  exports: [ResultsService],
})
export class ResultsModule {}
