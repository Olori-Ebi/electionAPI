import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn,
  ManyToOne, OneToMany, JoinColumn,
} from 'typeorm';
import { Election } from '../../elections/entities/election.entity';
import { BallotItem } from '../../ballots/entities/ballot-item.entity';

export enum CandidateStatus {
  PENDING    = 'pending',
  APPROVED   = 'approved',
  DISQUALIFIED = 'disqualified',
  WITHDRAWN  = 'withdrawn',
}

@Entity('candidates')
export class Candidate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  fullName: string;

  @Column({ nullable: true })
  party: string;

  @Column({ nullable: true })
  constituency: string;

  @Column({ nullable: true })
  photoUrl: string;

  @Column({ type: 'text', nullable: true })
  manifesto: string;

  @Column({ type: 'enum', enum: CandidateStatus, default: CandidateStatus.PENDING })
  status: CandidateStatus;

  @Column({ default: 0 })
  ballotPosition: number;       // ordering on the ballot

  @ManyToOne(() => Election, (e) => e.candidates, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'electionId' })
  election: Election;

  @Column()
  electionId: string;

  @OneToMany(() => BallotItem, (bi) => bi.candidate)
  ballotItems: BallotItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
