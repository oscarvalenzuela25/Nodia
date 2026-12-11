import { Controller, Get, Header, Headers, Param, StreamableFile, UseGuards } from '@nestjs/common';
import { ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../../auth/auth.guard.js';
import { ReadEcommerceStorefrontMedia } from '../use-case/read-ecommerce-storefront-media.use-case.js';
import { STOREFRONT_HOST_HEADER, STOREFRONT_KEY_HEADER, StorefrontAccessGuard } from './storefront-access.guard.js';

@ApiTags('Ecommerce')
@Controller('ecommerce/storefront')
export class EcommerceStorefrontMediaController {
  constructor(private readonly media: ReadEcommerceStorefrontMedia) {}

  @Get('media/:derivativeId/:digest')
  @Public()
  @UseGuards(StorefrontAccessGuard)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiHeader({ name: STOREFRONT_HOST_HEADER, required: true })
  @ApiHeader({ name: STOREFRONT_KEY_HEADER, required: true })
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' }, content: { 'image/jpeg': {} } })
  async read(
    @Headers(STOREFRONT_HOST_HEADER) host: unknown,
    @Param('derivativeId') id: string,
    @Param('digest') digest: string,
  ) {
    const bytes = await this.media.execute(host, id, digest);
    return new StreamableFile(bytes, { type: 'image/jpeg', length: bytes.length });
  }
}
