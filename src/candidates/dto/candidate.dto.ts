import {
  IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Min,
} from 'class-validator';
import { CandidateStatus } from '../entities/candidate.entity';

export class CreateCandidateDto {
  @IsString() @IsNotEmpty()
  fullName: string;

  @IsString() @IsOptional()
  party?: string;

  @IsString() @IsOptional()
  constituency?: string;

  @IsString() @IsOptional()
  photoUrl?: string;

  @IsString() @IsOptional()
  manifesto?: string;

  @IsInt() @Min(0) @IsOptional()
  ballotPosition?: number;
}

export class UpdateCandidateDto {
  @IsString() @IsOptional()
  fullName?: string;

  @IsString() @IsOptional()
  party?: string;

  @IsString() @IsOptional()
  manifesto?: string;

  @IsEnum(CandidateStatus) @IsOptional()
  status?: CandidateStatus;
}
