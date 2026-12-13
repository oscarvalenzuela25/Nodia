import { Body, Controller, Get, Header, Headers, Put, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import {
  ReferenceScenarioDto,
  ReferenceSettingsDto,
  UpdateReferenceScenarioDto,
} from './reference-settings.dto.js';
import { EcommerceReferenceSettingsUseCase } from './reference-settings.use-case.js';

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce/reference')
export class EcommerceReferenceSettingsController {
  constructor(private readonly settings: EcommerceReferenceSettingsUseCase) {}

  @Get('settings')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @ApiOkResponse({ type: ReferenceSettingsDto })
  read(@Req() request: AuthRequest): Promise<ReferenceSettingsDto> {
    return this.settings.read(actorReference(request.auth));
  }

  @Put('settings/scenario')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'UUID v4 of the exact demo scenario command',
    schema: { type: 'string', format: 'uuid' },
  })
  @ApiOkResponse({ type: ReferenceScenarioDto })
  updateScenario(
    @Body() command: UpdateReferenceScenarioDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ): Promise<ReferenceScenarioDto> {
    return this.settings.updateScenario(actorReference(request.auth), requestKey, command);
  }
}
