import {
  Body, Controller, Get, Header, Headers, Param, ParseUUIDPipe, Patch, Post, Put,
  Query, Req,
} from '@nestjs/common';
import {
  ApiBearerAuth, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiOperation, ApiTags,
} from '@nestjs/swagger';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import {
  ChangeEcommerceCategoryStatusDto, CreateEcommerceCategoryDto, ListEcommerceCategoriesDto,
  ListEcommerceCategoriesResponseDto, MutateEcommerceCategoryResponseDto,
  ReadEcommerceCategoryResponseDto, UpdateEcommerceCategoryDto,
} from './dto/ecommerce-category.dto.js';
import {
  ReadEcommerceDraftDto, SaveEcommerceDraftDto, SaveEcommerceDraftResponseDto,
} from './dto/ecommerce-content.dto.js';
import { CreateEcommerceStoreDto, CreateEcommerceStoreResponseDto } from './dto/ecommerce-create-store.dto.js';
import { ReadEcommerceStoreQueryDto, ReadEcommerceStoreResponseDto } from './dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from './ecommerce-command.js';
import { EcommerceCategoriesUseCase } from './use-case/ecommerce-categories.use-case.js';
import { EcommerceStoreDraftUseCase } from './use-case/ecommerce-store-draft.use-case.js';
import { ReadEcommerceStoreUseCase } from './use-case/read-ecommerce-store.use-case.js';

const Intent = ApiHeader({
  name: 'Idempotency-Key',
  required: true,
  description: 'UUID v4 of the exact administrative command',
  schema: { type: 'string', format: 'uuid' },
});

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceController {
  constructor(
    private readonly readStore: ReadEcommerceStoreUseCase,
    private readonly storeDraft: EcommerceStoreDraftUseCase,
    private readonly categories: EcommerceCategoriesUseCase,
  ) {}

  @Get('stores')
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Read the store for one authorized business' })
  @ApiOkResponse({ type: ReadEcommerceStoreResponseDto })
  read(
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ): Promise<ReadEcommerceStoreResponseDto> {
    return this.readStore.execute(query.businessId, actorReference(request.auth));
  }

  @Post('stores')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiCreatedResponse({ type: CreateEcommerceStoreResponseDto })
  create(
    @Body() body: CreateEcommerceStoreDto,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.storeDraft.create(actorReference(request.auth), ecommerceRequestKey(key), body);
  }

  @Get('stores/:storeId/content')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: ReadEcommerceDraftDto })
  readDraft(
    @Query() query: ReadEcommerceStoreQueryDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.storeDraft.read(actorReference(request.auth), query.businessId, storeId);
  }

  @Put('stores/:storeId/content/draft')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiOkResponse({ type: SaveEcommerceDraftResponseDto })
  saveDraft(
    @Body() body: SaveEcommerceDraftDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.storeDraft.save(actorReference(request.auth), storeId, ecommerceRequestKey(key), body);
  }

  @Get('stores/:storeId/categories')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: ListEcommerceCategoriesResponseDto })
  listCategories(
    @Query() query: ListEcommerceCategoriesDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.categories.list(actorReference(request.auth), storeId, query);
  }

  @Get('stores/:storeId/categories/:categoryId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: ReadEcommerceCategoryResponseDto })
  readCategory(
    @Query() query: ReadEcommerceStoreQueryDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Req() request: AuthRequest,
  ) {
    return this.categories.read(actorReference(request.auth), query.businessId, storeId, categoryId);
  }

  @Post('stores/:storeId/categories')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiCreatedResponse({ type: MutateEcommerceCategoryResponseDto })
  createCategory(
    @Body() body: CreateEcommerceCategoryDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.categories.create(actorReference(request.auth), storeId, ecommerceRequestKey(key), body);
  }

  @Patch('stores/:storeId/categories/:categoryId')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiOkResponse({ type: MutateEcommerceCategoryResponseDto })
  updateCategory(
    @Body() body: UpdateEcommerceCategoryDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.categories.update(actorReference(request.auth), storeId, categoryId, ecommerceRequestKey(key), body);
  }

  @Patch('stores/:storeId/categories/:categoryId/status')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiOkResponse({ type: MutateEcommerceCategoryResponseDto })
  changeCategoryStatus(
    @Body() body: ChangeEcommerceCategoryStatusDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('categoryId', ParseUUIDPipe) categoryId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.categories.changeStatus(actorReference(request.auth), storeId, categoryId, ecommerceRequestKey(key), body);
  }
}
