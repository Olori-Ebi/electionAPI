import {
  IsEmail, IsEnum, IsNotEmpty, IsOptional,
  IsString, MinLength,
} from 'class-validator';
import { VoterRole } from '../../voters/entities/voter.entity';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString() @IsNotEmpty()
  fullName: string;

  @IsString() @IsNotEmpty()
  nationalId: string;

  @IsString() @MinLength(8)
  password: string;

  @IsString() @IsOptional()
  constituency?: string;

  @IsEnum(VoterRole) @IsOptional()
  role?: VoterRole;
}

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString() @IsNotEmpty()
  password: string;
}
