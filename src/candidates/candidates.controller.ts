import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, UseGuards, ParseUUIDPipe, HttpCode, HttpStatus,
} from '@nestjs/common';
import { CandidatesService } from './candidates.service';
import { CreateCandidateDto, UpdateCandidateDto } from './dto/candidate.dto';
import { JwtAuthGuard, RolesGuard, Roles } from '../common/guards';
import { CurrentVoter } from '../common/decorators';
import { Voter, VoterRole } from '../voters/entities/voter.entity';

@Controller('elections/:electionId/candidates')
export class CandidatesController {
  constructor(private svc: CandidatesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(VoterRole.ADMIN)
  create(
    @Param('electionId', ParseUUIDPipe) electionId: string,
    @Body() dto: CreateCandidateDto,
    @CurrentVoter() v: Voter,
  ) {
    return this.svc.create(electionId, dto, v);
  }

  @Get()
  findAll(@Param('electionId', ParseUUIDPipe) electionId: string) {
    return this.svc.findAll(electionId);
  }

  @Get(':id')
  findOne(
    @Param('electionId', ParseUUIDPipe) electionId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.svc.findOne(electionId, id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(VoterRole.ADMIN)
  update(
    @Param('electionId', ParseUUIDPipe) electionId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCandidateDto,
    @CurrentVoter() v: Voter,
  ) {
    return this.svc.update(electionId, id, dto, v);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(VoterRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('electionId', ParseUUIDPipe) electionId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentVoter() v: Voter,
  ) {
    return this.svc.remove(electionId, id, v);
  }
}
