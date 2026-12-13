import { Controller, Get, Header, Headers, UseGuards } from '@nestjs/common';
import {
  ApiExtraModels, ApiForbiddenResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse,
  ApiOperation, ApiServiceUnavailableResponse, ApiTags, getSchemaPath,
} from '@nestjs/swagger';
import { Public } from '../../auth/auth.guard.js';
import {
  storefrontCompositionVersion, StorefrontAliasDto, StorefrontBootstrapDto, StorefrontErrorDto,
} from '../dto/storefront-bootstrap.dto.js';
import { ReadStorefrontBootstrapUseCase } from '../use-case/read-storefront-bootstrap.use-case.js';
import {
  STOREFRONT_HOST_HEADER, STOREFRONT_KEY_HEADER, StorefrontAccessGuard, storefrontKeyPattern,
} from './storefront-access.guard.js';
import { STOREFRONT_COMPOSITION_HEADER } from './storefront-projection.js';

@ApiTags('Ecommerce')
@ApiExtraModels(StorefrontBootstrapDto, StorefrontAliasDto)
@Controller('ecommerce/storefront')
export class StorefrontController {
  constructor(private readonly bootstrap: ReadStorefrontBootstrapUseCase) {}

  @Get('bootstrap')
  @Public()
  @UseGuards(StorefrontAccessGuard)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read the published storefront for an authenticated renderer host' })
  @ApiHeader({
    name: STOREFRONT_HOST_HEADER,
    required: true,
    description: 'Domain normalized to ASCII by the trusted storefront frontend',
    schema: { type: 'string', maxLength: 254 },
  })
  @ApiHeader({
    name: STOREFRONT_KEY_HEADER,
    required: true,
    description: 'Private renderer credential',
    schema: { type: 'string', pattern: storefrontKeyPattern.source },
  })
  @ApiHeader({ name: STOREFRONT_COMPOSITION_HEADER, required: false, schema: { enum: [String(storefrontCompositionVersion)] } })
  @ApiHeader({ name: 'X-Nodia-Storefront-Discovery', required: false, schema: { enum: ['1'] } })
  @ApiOkResponse({
    description: 'Published snapshot or canonical destination for an active alias',
    schema: {
      oneOf: [
        { $ref: getSchemaPath(StorefrontBootstrapDto) },
        { $ref: getSchemaPath(StorefrontAliasDto) },
      ],
    },
  })
  @ApiForbiddenResponse({ type: StorefrontErrorDto })
  @ApiNotFoundResponse({ type: StorefrontErrorDto })
  @ApiServiceUnavailableResponse({ type: StorefrontErrorDto })
  read(
    @Headers(STOREFRONT_HOST_HEADER) host: unknown,
    @Headers(STOREFRONT_COMPOSITION_HEADER) composition: unknown,
    @Headers('X-Nodia-Storefront-Discovery') discovery: unknown,
  ): Promise<StorefrontBootstrapDto | StorefrontAliasDto> {
    return this.bootstrap.execute(host, composition, discovery);
  }
}
