import {
  Entity, PrimaryGeneratedColumn, Column,
  ManyToOne, JoinColumn, CreateDateColumn,
} from 'typeorm';
import { Ballot } from './ballot.entity';
import { Candidate } from '../../candidates/entities/candidate.entity';

@Entity('ballot_items')
export class BallotItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Ballot, (b) => b.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ballotId' })
  ballot: Ballot;

  @Column()
  ballotId: string;

  @ManyToOne(() => Candidate, (c) => c.ballotItems)
  @JoinColumn({ name: 'candidateId' })
  candidate: Candidate;

  @Column()
  candidateId: string;

  @Column({ nullable: true })
  preference: number;   // for ranked-choice elections (1 = first pref)

  @CreateDateColumn()
  createdAt: Date;
}
