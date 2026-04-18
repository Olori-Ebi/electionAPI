import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, Query, UseGuards,
  ParseUUIDPipe, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ElectionsService } from './elections.service';
import { CreateElectionDto, UpdateElectionDto } from './dto/election.dto';
import { ElectionStatus } from './entities/election.entity';
import { JwtAuthGuard, RolesGuard, Roles } from '../common/guards';
import { CurrentVoter } from '../common/decorators';
import { Voter, VoterRole } from '../voters/entities/voter.entity';

@Controller('elections')
export class ElectionsController {
  constructor(private svc: ElectionsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(VoterRole.ADMIN)
  create(@Body() dto: CreateElectionDto, @CurrentVoter() v: Voter) {
    return this.svc.create(dto, v);
  }

  @Get()
  findAll(@Query('status') status?: ElectionStatus) {
    return this.svc.findAll(status);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(VoterRole.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateElectionDto,
    @CurrentVoter() v: Voter,
  ) {
    return this.svc.update(id, dto, v);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(VoterRole.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentVoter() v: Voter) {
    return this.svc.remove(id, v);
  }
}
