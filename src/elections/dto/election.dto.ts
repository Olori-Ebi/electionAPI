import {
  IsArray, IsBoolean, IsDateString, IsEnum,
  IsInt, IsNotEmpty, IsOptional, IsString, Min,
} from 'class-validator';
import { ElectionStatus, ElectionType } from '../entities/election.entity';

export class CreateElectionDto {
  @IsString() @IsNotEmpty()
  title: string;

  @IsString() @IsOptional()
  description?: string;

  @IsEnum(ElectionType) @IsOptional()
  type?: ElectionType;

  @IsDateString()
  startsAt: string;

  @IsDateString()
  endsAt: string;

  @IsBoolean() @IsOptional()
  allowMultipleWinners?: boolean;

  @IsInt() @Min(1) @IsOptional()
  maxVotesPerBallot?: number;

  @IsBoolean() @IsOptional()
  requireConstituencyMatch?: boolean;

  @IsArray() @IsString({ each: true }) @IsOptional()
  constituencies?: string[];
}

export class UpdateElectionDto {
  @IsString() @IsOptional()
  title?: string;

  @IsString() @IsOptional()
  description?: string;

  @IsEnum(ElectionStatus) @IsOptional()
  status?: ElectionStatus;

  @IsDateString() @IsOptional()
  startsAt?: string;

  @IsDateString() @IsOptional()
  endsAt?: string;
}
