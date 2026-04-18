import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, ManyToOne, OneToMany,
  JoinColumn, Index,
} from 'typeorm';
import { Voter } from '../../voters/entities/voter.entity';
import { Election } from '../../elections/entities/election.entity';
import { BallotItem } from './ballot-item.entity';

@Entity('ballots')
@Index(['voterId', 'electionId'], { unique: true })   // one ballot per voter per election
export class Ballot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => Voter, (v) => v.ballots)
  @JoinColumn({ name: 'voterId' })
  voter: Voter;

  @Column()
  voterId: string;

  @ManyToOne(() => Election, (e) => e.ballots)
  @JoinColumn({ name: 'electionId' })
  election: Election;

  @Column()
  electionId: string;

  @Column({ nullable: true })
  constituency: string;    // snapshot of voter's constituency at time of casting

  @Column({ nullable: true })
  ipAddress: string;       // audit trail

  @Column({ nullable: true })
  userAgent: string;

  @OneToMany(() => BallotItem, (bi) => bi.ballot, { cascade: true, eager: true })
  items: BallotItem[];

  @CreateDateColumn()
  castedAt: Date;
}
