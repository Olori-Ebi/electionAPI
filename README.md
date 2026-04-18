# Election API

A robust live election voting backend built with NestJS, PostgreSQL, Redis, and WebSockets.

## Stack

| Layer       | Technology                          |
|-------------|-------------------------------------|
| Framework   | NestJS 10 (TypeScript)              |
| Database    | PostgreSQL + TypeORM                |
| Cache/Tally | Redis (ioredis)                     |
| Realtime    | Socket.IO WebSockets                |
| Auth        | JWT + Passport (bcrypt, role-based) |
| Scheduling  | @nestjs/schedule (cron jobs)        |

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy and configure environment
cp .env.example .env

# 3. Start PostgreSQL and Redis (Docker)
docker run -d --name postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=election_db -p 5432:5432 postgres:16
docker run -d --name redis -p 6379:6379 redis:7

# 4. Start dev mode (auto-creates tables via synchronize: true)
npm run start:dev

# 5. Production build
npm run build && npm run start:prod
```

---

## Domain Model

```
Voter
  └── Ballot  [unique: voterId + electionId]
        └── BallotItem
              └── Candidate

Election
  └── Candidate
```

### Roles
| Role       | Capabilities                                                  |
|------------|---------------------------------------------------------------|
| admin      | Create/manage elections & candidates, view audit ballots      |
| voter      | Cast ballots, view results, watch live tallies via WebSocket  |
| observer   | View results and live tallies only (no ballot casting)        |

---

## REST API  —  prefix: /api/v1

### Auth

| Method | Path           | Auth   | Description          |
|--------|----------------|--------|----------------------|
| POST   | /auth/register | Public | Register voter/admin |
| POST   | /auth/login    | Public | Login, receive JWT   |

Register body:
```json
{
  "email": "voter@example.com",
  "fullName": "Amaka Osei",
  "nationalId": "NGA-12345678",
  "password": "securepass",
  "constituency": "Lagos Island",
  "role": "voter"
}
```

---

### Elections

| Method | Path           | Auth      | Description                     |
|--------|----------------|-----------|---------------------------------|
| POST   | /elections     | Admin JWT | Create election                 |
| GET    | /elections     | Public    | List all (?status= filter)      |
| GET    | /elections/:id | Public    | Single election + candidates    |
| PATCH  | /elections/:id | Admin JWT | Update title, status, dates     |
| DELETE | /elections/:id | Admin JWT | Delete (blocked if active)      |

Create body:
```json
{
  "title": "2027 Presidential Election",
  "type": "general",
  "startsAt": "2027-02-20T07:00:00Z",
  "endsAt": "2027-02-20T19:00:00Z",
  "maxVotesPerBallot": 1,
  "requireConstituencyMatch": false,
  "constituencies": ["Lagos Island", "Abuja Central", "Kano North"]
}
```

Status flow: upcoming → active → closed → certified
Auto-transitions run every minute via cron job.

---

### Candidates

| Method | Path                           | Auth      | Description                      |
|--------|--------------------------------|-----------|----------------------------------|
| POST   | /elections/:id/candidates      | Admin JWT | Add candidate                    |
| GET    | /elections/:id/candidates      | Public    | List candidates                  |
| GET    | /elections/:id/candidates/:cid | Public    | Single candidate                 |
| PATCH  | /elections/:id/candidates/:cid | Admin JWT | Approve / disqualify / update    |
| DELETE | /elections/:id/candidates/:cid | Admin JWT | Remove (blocked if active)       |

Statuses: pending → approved | disqualified | withdrawn
Only approved candidates appear on ballots.

---

### Ballots (Voting)

| Method | Path                          | Auth      | Description                  |
|--------|-------------------------------|-----------|------------------------------|
| POST   | /elections/:id/ballots        | Voter JWT | Cast ballot                  |
| GET    | /elections/:id/ballots/mine   | Voter JWT | Check own ballot status      |
| GET    | /elections/:id/ballots        | Admin JWT | Full audit log               |

Cast ballot body:
```json
{
  "selections": [
    { "candidateId": "<uuid>", "preference": 1 }
  ]
}
```

Guards enforced:
- Election must be active and within time window
- One ballot per voter per election (DB unique index + service guard)
- Selection count cannot exceed maxVotesPerBallot
- No duplicate candidates in one ballot
- Candidates must be approved and belong to the election
- Optional constituency matching

---

### Results

| Method | Path                        | Auth   | Description                      |
|--------|-----------------------------|--------|----------------------------------|
| GET    | /elections/:id/results      | Public | Full results + analytics         |
| GET    | /elections/:id/results/live | Public | Raw live tally from Redis        |

Full results response includes: overall standings, per-constituency breakdowns,
winner flags, votes-over-time (last 24h by hour), turnout rate.

---

## WebSocket  —  ws://localhost:3000/elections

Authentication (optional — observers connect without token):
```js
const socket = io('http://localhost:3000/elections', {
  auth: { token: '<jwt>' }
});
```

Client → Server:
  watch_election    { electionId }   join room for live updates
  unwatch_election  { electionId }   leave room

Server → Client:
  tally_update    { electionId, tally: { candidateId: votes }, turnout, timestamp }
  status_change   { electionId, status, timestamp }

Example:
```js
socket.emit('watch_election', { electionId: '...' });
socket.on('tally_update', ({ tally, turnout }) => {
  // tally = { "cand-uuid-1": 820100, "cand-uuid-2": 600403 }
});
```

---

## Architecture Notes

**Redis tallies** — every ballot increments a Redis HASH with HINCRBY atomically.
The /results/live endpoint never touches Postgres under load. On cache miss
(e.g. after restart), the service warms Redis from a single Postgres aggregate.

**Constituency sub-tallies** — a separate hash per constituency enables per-region
breakdowns without GROUP BY queries on every request.

**Idempotency** — the DB unique index on (voterId, electionId) is the source of
truth. The service-layer guard prevents wasted writes but the DB constraint wins.

**Auto transitions** — @Cron(EVERY_MINUTE) scans elections and flips status based
on startsAt/endsAt. No external scheduler needed.

**Production checklist:**
- Set NODE_ENV=production (disables synchronize, use migrations)
- Use a strong JWT_SECRET (32+ random bytes)
- Enable Redis requirepass
- Reverse proxy with TLS (nginx/Caddy)
- Add rate limiting on POST /ballots (@nestjs/throttler)
