import {
  Injectable, CanActivate, ExecutionContext,
  ForbiddenException, Logger,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { WsException } from '@nestjs/websockets';
import { VoterRole } from '../../voters/entities/voter.entity';
import { AuthService } from '../../auth/auth.service';

// ── JWT HTTP guard ───────────────────────────────────────────────
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}

// ── Roles guard ─────────────────────────────────────────────────
export const ROLES_KEY = 'roles';
import { SetMetadata } from '@nestjs/common';
export const Roles = (...roles: VoterRole[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<VoterRole[]>(ROLES_KEY, [
      ctx.getHandler(), ctx.getClass(),
    ]);
    if (!required?.length) return true;
    const { user } = ctx.switchToHttp().getRequest();
    if (!required.includes(user?.role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}

// ── WS JWT guard ─────────────────────────────────────────────────
@Injectable()
export class WsJwtGuard implements CanActivate {
  private logger = new Logger(WsJwtGuard.name);

  constructor(
    private jwt: JwtService,
    private config: ConfigService,
    private auth: AuthService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const client = ctx.switchToWs().getClient<any>();
    const raw =
      client.handshake?.auth?.token ||
      client.handshake?.headers?.authorization;
    const token = raw?.startsWith('Bearer ') ? raw.slice(7) : raw;
    if (!token) throw new WsException('No token provided');

    try {
      const payload = this.jwt.verify(token, {
        secret: this.config.get<string>('JWT_SECRET'),
      });
      const voter = await this.auth.findById(payload.sub);
      if (!voter) throw new WsException('Voter not found');
      client.voter = voter;
      return true;
    } catch (e) {
      this.logger.warn(`WS auth failed: ${e.message}`);
      throw new WsException('Invalid token');
    }
  }
}
