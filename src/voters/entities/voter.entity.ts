import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, OneToMany,
} from 'typeorm';
import { Ballot } from '../../ballots/entities/ballot.entity';

export enum VoterRole {
  VOTER = 'voter',
  ADMIN = 'admin',
  OBSERVER = 'observer',
}

@Entity('voters')
export class Voter {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  email: string;

  @Column()
  fullName: string;

  @Column({ unique: true })
  nationalId: string;          // hashed on save

  @Column()
  password: string;

  @Column({ type: 'enum', enum: VoterRole, default: VoterRole.VOTER })
  role: VoterRole;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true })
  constituency: string;        // voter's home constituency

  @OneToMany(() => Ballot, (b) => b.voter)
  ballots: Ballot[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
