import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { NodiaCvLinkedInVariants } from '../types/nodia-cv-linkedin-content.types.js';

@Entity('nodia_cv_linkedin_contents')
export class NodiaCvLinkedInContentEntity {
  @PrimaryColumn('uuid') profile_id!: string;
  @Column('integer', { default: 1 }) revision!: number;
  @Column('smallint', { default: 1 }) schema_version!: number;
  @Column('jsonb') variants!: NodiaCvLinkedInVariants;
  @UpdateDateColumn({ type: 'timestamptz' }) updated_at!: Date;
}
