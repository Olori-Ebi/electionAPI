import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Voter } from '../../voters/entities/voter.entity';

export const CurrentVoter = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Voter => ctx.switchToHttp().getRequest().user,
);
