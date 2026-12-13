import {
  Body, Controller, Get, Header, Headers, HttpCode, Param, Post, Query, Res, UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../../auth/auth.guard.js';
import { ReadStorefrontCatalog } from '../use-case/read-storefront-catalog.use-case.js';
import { STOREFRONT_HOST_HEADER, STOREFRONT_KEY_HEADER, StorefrontAccessGuard } from './storefront-access.guard.js';
import { STOREFRONT_COMPOSITION_HEADER } from './storefront-projection.js';

function redirectStatus<T extends object>(response: Response, result: T): T {
  if ('canonicalHost' in result || 'redirectSlug' in result) response.status(308);
  return result;
}

@ApiTags('Ecommerce')
@ApiHeader({ name: STOREFRONT_HOST_HEADER, required: true, description: 'Trusted renderer host' })
@ApiHeader({ name: STOREFRONT_KEY_HEADER, required: true, description: 'Private renderer credential' })
@Controller('ecommerce/storefront')
@UseGuards(StorefrontAccessGuard)
export class StorefrontCatalogController {
  constructor(private readonly catalog: ReadStorefrontCatalog) {}

  @Get('listings')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read a public catalog page or search cursor page' })
  @ApiQuery({ name: 'page', required: false, type: String })
  @ApiQuery({ name: 'category', required: false, type: String })
  @ApiQuery({ name: 'collection', required: false, type: String })
  @ApiQuery({ name: 'discovery', required: false, enum: ['1'], description: 'Include total and public facets. Use repeated f.<key> for selections.' })
  @ApiQuery({ name: 'q', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: String })
  @ApiQuery({ name: 'sort', required: false, enum: ['title', 'newest', 'relevance'] })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  async listings(
    @Headers(STOREFRONT_HOST_HEADER) host: unknown,
    @Headers(STOREFRONT_COMPOSITION_HEADER) composition: unknown,
    @Query() query: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    return redirectStatus(response, await this.catalog.listings(host, query, composition));
  }

  @Get('listings/:slug')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  @ApiQuery({ name: 'discovery', required: false, enum: ['1'] })
  async listing(
    @Headers(STOREFRONT_HOST_HEADER) host: unknown,
    @Param('slug') slug: string,
    @Query('discovery') discovery: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    return redirectStatus(response, await this.catalog.listing(host, slug, discovery));
  }

  @Get('categories')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  async categories(@Headers(STOREFRONT_HOST_HEADER) host: unknown, @Res({ passthrough: true }) response: Response) {
    return redirectStatus(response, await this.catalog.categories(host));
  }

  @Get('categories/:slug')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  async category(
    @Headers(STOREFRONT_HOST_HEADER) host: unknown,
    @Param('slug') slug: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return redirectStatus(response, await this.catalog.category(host, slug));
  }

  @Get('collections')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  async collections(@Headers(STOREFRONT_HOST_HEADER) host: unknown, @Res({ passthrough: true }) response: Response) {
    return redirectStatus(response, await this.catalog.collections(host));
  }

  @Get('collections/:slug')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  async collection(
    @Headers(STOREFRONT_HOST_HEADER) host: unknown,
    @Param('slug') slug: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    return redirectStatus(response, await this.catalog.collection(host, slug));
  }

  @Get('catalog/urls')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  @ApiQuery({ name: 'discovery', required: false, enum: ['1'] })
  async urls(
    @Headers(STOREFRONT_HOST_HEADER) host: unknown,
    @Query('discovery') discovery: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    return redirectStatus(response, await this.catalog.urls(host, discovery));
  }

  @Get('catalog/cache')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  @ApiQuery({ name: 'since', required: false, type: String })
  async cache(
    @Headers(STOREFRONT_HOST_HEADER) host: unknown,
    @Query() query: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    return redirectStatus(response, await this.catalog.cache(host, query));
  }

  @Post('catalog/cache')
  @Public()
  @HttpCode(204)
  @Header('Cache-Control', 'private, no-store')
  acknowledge(@Headers(STOREFRONT_HOST_HEADER) host: unknown, @Body() body: unknown) {
    return this.catalog.acknowledge(host, body);
  }
}
