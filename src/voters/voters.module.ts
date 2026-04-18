import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Voter } from './entities/voter.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Voter])],
  exports: [TypeOrmModule],
})
export class VotersModule {}
