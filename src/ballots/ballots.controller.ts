import {
  Controller, Post, Get, Body, Param,
  UseGuards, ParseUUIDPipe, Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { BallotsService } from './ballots.service';
import { CastBallotDto } from './dto/ballot.dto';
import { JwtAuthGuard, RolesGuard, Roles } from '../common/guards';
import { CurrentVoter } from '../common/decorators';
import { Voter, VoterRole } from '../voters/entities/voter.entity';

@Controller('elections/:electionId/ballots')
@UseGuards(JwtAuthGuard)
export class BallotsController {
  constructor(private svc: BallotsService) {}

  @Post()
  castBallot(
    @Param('electionId', ParseUUIDPipe) electionId: string,
    @Body() dto: CastBallotDto,
    @CurrentVoter() voter: Voter,
    @Req() req: Request,
  ) {
    return this.svc.castBallot(electionId, dto, voter, req);
  }

  @Get('mine')
  getMyBallot(
    @Param('electionId', ParseUUIDPipe) electionId: string,
    @CurrentVoter() voter: Voter,
  ) {
    return this.svc.getMyBallot(electionId, voter);
  }

  // Admin audit endpoint
  @Get()
  @UseGuards(RolesGuard)
  @Roles(VoterRole.ADMIN)
  listBallots(@Param('electionId', ParseUUIDPipe) electionId: string) {
    return this.svc.listBallots(electionId);
  }
}
