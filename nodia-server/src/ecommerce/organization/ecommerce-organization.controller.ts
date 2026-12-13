import { Body, Controller, Get, Header, Headers, Param, ParseUUIDPipe, Post, Put, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { EcommerceAttributesUseCase } from './ecommerce-attributes.use-case.js';
import { EcommerceCollectionsUseCase } from './ecommerce-collections.use-case.js';
import {
  ChangeEcommerceAttributesDto, ChangeEcommerceCollectionPublicationDto, ListEcommerceCollectionsDto,
  SaveEcommerceAttributesDto, SaveEcommerceCollectionDto, SaveEcommerceListingAttributesDto, UpdateEcommerceCollectionDto,
} from './organization.dto.js';

const NoStore = Header('Cache-Control', 'private, no-store');
const Intent = ApiHeader({
  name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' },
});

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceOrganizationController {
  constructor(
    private readonly collections: EcommerceCollectionsUseCase,
    private readonly attributes: EcommerceAttributesUseCase,
  ) {}

  @Get('stores/:storeId/collections')
  @NoStore
  @ApiOperation({ summary: 'List scoped collection drafts and their publication state' })
  listCollections(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ListEcommerceCollectionsDto,
    @Req() request: AuthRequest,
  ) {
    return this.collections.list(actorReference(request.auth), storeId, query);
  }

  @Get('stores/:storeId/collections/:collectionId')
  @NoStore
  @ApiOperation({ summary: 'Read a collection draft and its current member eligibility' })
  readCollection(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('collectionId', ParseUUIDPipe) id: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.collections.detail(actorReference(request.auth), query.businessId, storeId, id);
  }

  @Get('stores/:storeId/collections/:collectionId/preview')
  @NoStore
  @ApiOperation({ summary: 'Preview eligible and excluded members of a scoped collection draft' })
  previewCollection(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('collectionId', ParseUUIDPipe) id: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.collections.detail(actorReference(request.auth), query.businessId, storeId, id);
  }

  @Post('stores/:storeId/collections')
  @NoStore
  @Intent
  @ApiOperation({ summary: 'Create a collection draft with its ordered members' })
  createCollection(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() body: SaveEcommerceCollectionDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.collections.save(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), body);
  }

  @Put('stores/:storeId/collections/:collectionId')
  @NoStore
  @Intent
  @ApiOperation({ summary: 'Replace an exact collection draft version' })
  updateCollection(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('collectionId', ParseUUIDPipe) id: string,
    @Body() body: UpdateEcommerceCollectionDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.collections.save(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), body,
      { id: id.toLowerCase(), expectedVersion: body.expectedVersion });
  }

  @Post('stores/:storeId/collections/:collectionId/publications')
  @NoStore
  @Intent
  @ApiOperation({ summary: 'Publish, withdraw or archive a collection at an exact version' })
  publishCollection(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('collectionId', ParseUUIDPipe) id: string,
    @Body() body: ChangeEcommerceCollectionPublicationDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.collections.publication(actorReference(request.auth), storeId, id.toLowerCase(), ecommerceRequestKey(requestKey), body);
  }

  @Get('stores/:storeId/attributes')
  @NoStore
  @ApiOperation({ summary: 'Read scoped attribute definitions and their editorial versions' })
  readAttributes(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.attributes.summary(actorReference(request.auth), query.businessId, storeId);
  }

  @Put('stores/:storeId/attributes')
  @NoStore
  @Intent
  @ApiOperation({ summary: 'Replace the attribute vocabulary at an exact draft version' })
  saveAttributes(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() body: SaveEcommerceAttributesDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.attributes.saveDefinitions(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), body);
  }

  @Get('stores/:storeId/listings/:listingId/attributes')
  @NoStore
  @ApiOperation({ summary: 'Read draft attribute assignments and option mappings for a scoped listing' })
  readListingAttributes(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.attributes.listing(actorReference(request.auth), query.businessId, storeId, listingId);
  }

  @Put('stores/:storeId/listings/:listingId/attributes')
  @NoStore
  @Intent
  @ApiOperation({ summary: 'Replace a listing’s typed draft attribute assignments at an exact version' })
  saveListingAttributes(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('listingId', ParseUUIDPipe) listingId: string,
    @Body() body: SaveEcommerceListingAttributesDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.attributes.saveListing(actorReference(request.auth), storeId, listingId.toLowerCase(), ecommerceRequestKey(requestKey), body);
  }

  @Post('stores/:storeId/attributes/publications')
  @NoStore
  @Intent
  @ApiOperation({ summary: 'Project the visible attribute definitions and assignments of an exact draft version' })
  publishAttributes(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() body: ChangeEcommerceAttributesDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.attributes.publication(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), body);
  }
}
