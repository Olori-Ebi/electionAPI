import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BallotsService } from './ballots.service';
import { BallotsController } from './ballots.controller';
import { ElectionGateway } from './election.gateway';
import { Ballot } from './entities/ballot.entity';
import { BallotItem } from './entities/ballot-item.entity';
import { Election } from '../elections/entities/election.entity';
import { Candidate } from '../candidates/entities/candidate.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Ballot, BallotItem, Election, Candidate]),
    AuthModule,
  ],
  providers: [BallotsService, ElectionGateway],
  controllers: [BallotsController],
  exports: [BallotsService, ElectionGateway],
})
export class BallotsModule {}
