import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { RedisModule } from './redis/redis.module';
import { AuthModule } from './auth/auth.module';
import { VotersModule } from './voters/voters.module';
import { ElectionsModule } from './elections/elections.module';
import { CandidatesModule } from './candidates/candidates.module';
import { BallotsModule } from './ballots/ballots.module';
import { ResultsModule } from './results/results.module';
import { Voter } from './voters/entities/voter.entity';
import { Election } from './elections/entities/election.entity';
import { Candidate } from './candidates/entities/candidate.entity';
import { Ballot } from './ballots/entities/ballot.entity';
import { BallotItem } from './ballots/entities/ballot-item.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (c: ConfigService) => ({
        type: 'postgres',
        host:     c.get('DB_HOST', 'localhost'),
        port:     c.get<number>('DB_PORT', 5432),
        username: c.get('DB_USERNAME', 'postgres'),
        password: c.get('DB_PASSWORD', 'postgres'),
        database: c.get('DB_NAME', 'election_db'),
        entities: [Voter, Election, Candidate, Ballot, BallotItem],
        synchronize: c.get('NODE_ENV') !== 'production',
        logging: c.get('NODE_ENV') === 'development',
      }),
    }),

    RedisModule,
    AuthModule,
    VotersModule,
    ElectionsModule,
    CandidatesModule,
    BallotsModule,
    ResultsModule,
  ],
})
export class AppModule {}
