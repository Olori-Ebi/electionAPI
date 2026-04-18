import {
  IsArray, IsInt, IsOptional, IsUUID, Min, ValidateNested, ArrayMinSize,
} from 'class-validator';
import { Type } from 'class-transformer';

export class BallotSelectionDto {
  @IsUUID()
  candidateId: string;

  @IsInt() @Min(1) @IsOptional()
  preference?: number;   // for ranked-choice
}

export class CastBallotDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => BallotSelectionDto)
  selections: BallotSelectionDto[];
}
