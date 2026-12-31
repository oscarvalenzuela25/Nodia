import type {
  CvAdditionalSectionDto,
  CvCertificationDto,
  CvContactDto,
  CvEducationDto,
  CvExperienceDto,
  CvLanguageDto,
  CvProjectDto,
  CvSkillAreaDto,
  CvWorkReferenceDto,
} from '../dto/nodia-cv-profile.dto.js';

export const NODIA_CV_ROUTE = '/nodia-cv';
export const NODIA_CV_CONTROLLER = 'nodia-cv';

export const CV_CONTENT_LANGUAGES = ['es', 'en'] as const;
export type CvContentLanguage = (typeof CV_CONTENT_LANGUAGES)[number];

interface NodiaCvProfileContent {
  second_title?: string;
  summary?: string;
  main_stack: string[];
  include_main_stack?: boolean;
  contact: CvContactDto;
  experiences: (CvExperienceDto & {
    id: string;
    highlights: string[];
    technologies: string[];
  })[];
  projects: (CvProjectDto & {
    id: string;
    contributions: string[];
    technologies: string[];
  })[];
  skill_areas: (CvSkillAreaDto & { id: string; skills: string[] })[];
  education: (CvEducationDto & { id: string })[];
  certifications: (CvCertificationDto & { id: string })[];
  languages: (CvLanguageDto & { id: string })[];
  additional_sections: (CvAdditionalSectionDto & {
    id: string;
    lines: string[];
  })[];
  work_references?: (CvWorkReferenceDto & { id: string })[];
}

export type NodiaCvProfileLocale = NodiaCvProfileContent & {
  professional_title?: string;
};

export interface NodiaCvProfileData extends NodiaCvProfileContent {
  content_language?: CvContentLanguage;
  translations?: Partial<Record<CvContentLanguage, NodiaCvProfileLocale>>;
}

export interface NodiaCvProfileSummary {
  id: string;
  revision: number;
  schema_version: number;
  created_at: Date;
  updated_at: Date;
  profile_name: string;
  full_name: string;
  professional_title?: string;
}

export type NodiaCvProfileDetail = NodiaCvProfileSummary & NodiaCvProfileData;

export type CvPdfFactLinks = Record<
  string,
  | { kind: 'verification'; url: string }
  | { kind: 'publication'; text: string; urls: string[] }
>;

export type NodiaCvGenerationProfileSnapshot = NodiaCvProfileDetail & {
  // Private render metadata restored from a saved CV, keyed by its evidence IDs.
  pdf_links?: CvPdfFactLinks;
};
