import { Controller, Get, Header, Param, Query, Req, StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadReferencePreviewUseCase } from './read-reference-preview.use-case.js';
import { ReferencePreviewMediaParamsDto, ReferencePreviewMediaQueryDto, ReferencePreviewResponseDto } from './reference-preview.dto.js';

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce/reference')
export class ReferencePreviewController {
  constructor(private readonly preview: ReadReferencePreviewUseCase) {}

  @Get('storefront')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @ApiOkResponse({ type: ReferencePreviewResponseDto })
  read(@Req() request: AuthRequest) {
    return this.preview.read(actorReference(request.auth));
  }

  @Get('storefront/media/:id/:digest')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces('image/jpeg')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  async media(
    @Req() request: AuthRequest,
    @Param() params: ReferencePreviewMediaParamsDto,
    @Query() query: ReferencePreviewMediaQueryDto,
  ) {
    const bytes = await this.preview.media(actorReference(request.auth), params.id, params.digest, query.revision);
    return new StreamableFile(bytes, { type: 'image/jpeg', length: bytes.length });
  }
}
