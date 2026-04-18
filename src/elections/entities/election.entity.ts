import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, OneToMany,
} from 'typeorm';
import { Candidate } from '../../candidates/entities/candidate.entity';
import { Ballot } from '../../ballots/entities/ballot.entity';

export enum ElectionStatus {
  UPCOMING  = 'upcoming',
  ACTIVE    = 'active',
  SUSPENDED = 'suspended',
  CLOSED    = 'closed',
  CERTIFIED = 'certified',   // results officially certified
}

export enum ElectionType {
  GENERAL       = 'general',
  PRIMARY       = 'primary',
  LOCAL         = 'local',
  REFERENDUM    = 'referendum',
  BY_ELECTION   = 'by_election',
}

@Entity('elections')
export class Election {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'enum', enum: ElectionType, default: ElectionType.GENERAL })
  type: ElectionType;

  @Column({ type: 'enum', enum: ElectionStatus, default: ElectionStatus.UPCOMING })
  status: ElectionStatus;

  @Column({ type: 'timestamptz' })
  startsAt: Date;

  @Column({ type: 'timestamptz' })
  endsAt: Date;

  @Column({ default: false })
  allowMultipleWinners: boolean;  // e.g. proportional / multi-seat

  @Column({ default: 1 })
  maxVotesPerBallot: number;      // how many candidates a voter can pick

  @Column({ default: false })
  requireConstituencyMatch: boolean;  // voter must be in candidate's constituency

  @Column('text', { array: true, default: [] })
  constituencies: string[];       // all constituencies in this election

  @Column({ nullable: true })
  createdById: string;

  @OneToMany(() => Candidate, (c) => c.election, { cascade: true })
  candidates: Candidate[];

  @OneToMany(() => Ballot, (b) => b.election)
  ballots: Ballot[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
