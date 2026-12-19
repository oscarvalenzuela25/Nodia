import type { CvContentLanguage } from './nodia-cv-profile.types.js';

export interface NodiaCvLinkedInLink {
  label: string;
  url: string;
}

export interface NodiaCvLinkedInText {
  headline: string;
  about: string;
  about_link?: NodiaCvLinkedInLink;
}

export interface NodiaCvLinkedInVariant extends NodiaCvLinkedInText {
  reviewed_profile_revision: number | null;
}

export type NodiaCvLinkedInVariants = Partial<
  Record<CvContentLanguage, NodiaCvLinkedInVariant>
>;

export interface ReplaceNodiaCvLinkedInContent {
  expected_revision: number;
  expected_profile_revision: number;
  variants: Partial<Record<CvContentLanguage, NodiaCvLinkedInText>>;
  reviewed_languages: CvContentLanguage[];
}

export interface NodiaCvLinkedInContent {
  profile_id: string;
  revision: number;
  profile_revision: number;
  primary_language: CvContentLanguage;
  variants: NodiaCvLinkedInVariants;
}
