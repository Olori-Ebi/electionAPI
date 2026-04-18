import {
  WebSocketGateway, WebSocketServer,
  SubscribeMessage, MessageBody, ConnectedSocket,
  OnGatewayConnection, OnGatewayDisconnect,
  WsException,
} from '@nestjs/websockets';
import { UseGuards, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth/auth.service';
import { WsJwtGuard } from '../common/guards';

@WebSocketGateway({
  cors: { origin: '*', credentials: true },
  namespace: '/elections',
})
export class ElectionGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server: Server;
  private logger = new Logger(ElectionGateway.name);

  constructor(
    private jwt: JwtService,
    private config: ConfigService,
    private auth: AuthService,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const raw =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization;
      const token = raw?.startsWith('Bearer ') ? raw.slice(7) : raw;

      if (token) {
        const payload = this.jwt.verify(token, {
          secret: this.config.get<string>('JWT_SECRET'),
        });
        const voter = await this.auth.findById(payload.sub);
        if (voter) {
          (client as any).voter = voter;
          this.logger.log(`Authenticated: ${voter.fullName} (${client.id})`);
          return;
        }
      }
      // Anonymous observer — can watch but not vote
      this.logger.log(`Observer connected: ${client.id}`);
    } catch {
      this.logger.log(`Anonymous observer: ${client.id}`);
    }
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Disconnected: ${client.id}`);
  }

  @SubscribeMessage('watch_election')
  async handleWatch(
    @MessageBody() data: { electionId: string },
    @ConnectedSocket() client: Socket,
  ) {
    await client.join(`election:${data.electionId}`);
    this.logger.log(`${client.id} watching election ${data.electionId}`);
    return { event: 'watching', electionId: data.electionId };
  }

  @SubscribeMessage('unwatch_election')
  async handleUnwatch(
    @MessageBody() data: { electionId: string },
    @ConnectedSocket() client: Socket,
  ) {
    await client.leave(`election:${data.electionId}`);
    return { event: 'unwatched', electionId: data.electionId };
  }

  // ── Server → clients ────────────────────────────────────────────
  broadcastTallyUpdate(
    electionId: string,
    tally: Record<string, number>,
    turnout: number,
  ) {
    this.server.to(`election:${electionId}`).emit('tally_update', {
      electionId,
      tally,
      turnout,
      timestamp: new Date().toISOString(),
    });
  }

  broadcastStatusChange(electionId: string, status: string) {
    this.server.to(`election:${electionId}`).emit('status_change', {
      electionId,
      status,
      timestamp: new Date().toISOString(),
    });
  }
}
