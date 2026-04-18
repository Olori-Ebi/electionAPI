import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ResultsService } from './results.service';

@Controller('elections/:electionId/results')
export class ResultsController {
  constructor(private svc: ResultsService) {}

  @Get()
  getResults(@Param('electionId', ParseUUIDPipe) electionId: string) {
    return this.svc.getResults(electionId);
  }

  @Get('live')
  getLiveTally(@Param('electionId', ParseUUIDPipe) electionId: string) {
    return this.svc.getLiveTally(electionId);
  }
}
