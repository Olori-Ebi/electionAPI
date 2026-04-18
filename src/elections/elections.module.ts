import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ElectionsService } from './elections.service';
import { ElectionsController } from './elections.controller';
import { Election } from './entities/election.entity';
import { ResultsModule } from '../results/results.module';

@Module({
  imports: [TypeOrmModule.forFeature([Election]), ResultsModule],
  providers: [ElectionsService],
  controllers: [ElectionsController],
  exports: [ElectionsService],
})
export class ElectionsModule {}
