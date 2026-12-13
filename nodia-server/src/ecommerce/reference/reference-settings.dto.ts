import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';
import type { ReferencePreviewState } from './reference-preview.repository.js';
import {
  referenceScenarioKinds,
  referenceScenarioVersionPattern,
  type ReferenceScenarioKind,
} from './reference-scenario.js';

class ReferenceSettingsStoreDto implements ReferencePreviewState {
  @ApiProperty({ format: 'uuid' })
  businessId: string;

  @ApiProperty({ enum: ['inactive', 'unpublished', 'published'] })
  state: ReferencePreviewState['state'];

  @ApiProperty({ type: String, nullable: true })
  revision: string | null;
}

export class ReferenceScenarioDto {
  @ApiProperty({ enum: referenceScenarioKinds })
  kind: ReferenceScenarioKind;

  @ApiProperty({ type: String, pattern: referenceScenarioVersionPattern.source })
  version: string;
}

export class ReferenceSettingsDto {
  @ApiProperty({ type: ReferenceSettingsStoreDto, nullable: true })
  reference: ReferenceSettingsStoreDto | null;

  @ApiProperty({ type: ReferenceScenarioDto })
  scenario: ReferenceScenarioDto;
}

export class UpdateReferenceScenarioDto {
  @ApiProperty({ enum: referenceScenarioKinds })
  @IsIn(referenceScenarioKinds)
  kind: ReferenceScenarioKind;

  @ApiProperty({ type: String, pattern: referenceScenarioVersionPattern.source })
  @IsString()
  @Matches(referenceScenarioVersionPattern)
  expectedVersion: string;
}
