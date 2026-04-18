import {
  Injectable, OnModuleInit, OnModuleDestroy, Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  client: Redis;

  constructor(private config: ConfigService) {}

  onModuleInit() {
    this.client = new Redis({
      host: this.config.get('REDIS_HOST', 'localhost'),
      port: this.config.get<number>('REDIS_PORT', 6379),
      password: this.config.get('REDIS_PASSWORD') || undefined,
      retryStrategy: (t) => Math.min(t * 80, 3000),
    });
    this.client.on('connect', () => this.logger.log('Redis connected'));
    this.client.on('error', (e) => this.logger.error('Redis error', e.message));
  }

  async onModuleDestroy() { await this.client.quit(); }

  // ── Tally helpers ───────────────────────────────────────────────
  tallyKey(electionId: string)               { return `election:${electionId}:tally`; }
  constituencyKey(electionId: string, c: string) { return `election:${electionId}:constituency:${c}`; }
  turnoutKey(electionId: string)             { return `election:${electionId}:turnout`; }

  async incrementTally(electionId: string, candidateId: string): Promise<number> {
    return this.client.hincrby(this.tallyKey(electionId), candidateId, 1);
  }

  async incrementConstituencyTally(
    electionId: string, constituency: string, candidateId: string,
  ): Promise<void> {
    await this.client.hincrby(this.constituencyKey(electionId, constituency), candidateId, 1);
  }

  async incrementTurnout(electionId: string): Promise<number> {
    return this.client.incr(this.turnoutKey(electionId));
  }

  async getTally(electionId: string): Promise<Record<string, number>> {
    return this.parseHash(await this.client.hgetall(this.tallyKey(electionId)));
  }

  async getConstituencyTally(
    electionId: string, constituency: string,
  ): Promise<Record<string, number>> {
    return this.parseHash(
      await this.client.hgetall(this.constituencyKey(electionId, constituency)),
    );
  }

  async getTurnout(electionId: string): Promise<number> {
    return parseInt((await this.client.get(this.turnoutKey(electionId))) ?? '0', 10);
  }

  async seedTally(electionId: string, counts: Record<string, number>): Promise<void> {
    const key = this.tallyKey(electionId);
    await this.client.del(key);
    if (Object.keys(counts).length) await this.client.hset(key, counts as any);
  }

  async expireElectionKeys(electionId: string, ttl = 86400): Promise<void> {
    const keys = await this.client.keys(`election:${electionId}:*`);
    if (keys.length) await Promise.all(keys.map((k) => this.client.expire(k, ttl)));
  }

  // ── Generic ─────────────────────────────────────────────────────
  async get(key: string) { return this.client.get(key); }
  async set(key: string, val: string, ttl?: number) {
    ttl ? await this.client.setex(key, ttl, val) : await this.client.set(key, val);
  }
  async del(key: string) { return this.client.del(key); }
  async publish(channel: string, msg: string) { return this.client.publish(channel, msg); }

  private parseHash(raw: Record<string, string> | null): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw ?? {})) out[k] = parseInt(v, 10);
    return out;
  }
}
