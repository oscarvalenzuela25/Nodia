import {
  Body, Controller, Get, Header, Headers, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req, Res,
  StreamableFile, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiAcceptedResponse, ApiBearerAuth, ApiBody, ApiConsumes, ApiHeader, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Readable } from 'node:stream';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { CatalogExportUseCase } from './catalog-export.use-case.js';
import { CatalogImportUseCase } from './catalog-import.use-case.js';
import { ConfirmCatalogImportDto, ExportCatalogDto, ListCatalogImportGroupsDto, PrepareCatalogImportDto } from './catalog-transfer.dto.js';
import { CatalogTransferUploadInterceptor } from './catalog-transfer-upload.interceptor.js';
import { catalogTransferFormats, catalogTransferLimits } from './transfer-format.js';

const intentHeader = ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } });

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class CatalogTransferController {
  constructor(private readonly imports: CatalogImportUseCase, private readonly exports: CatalogExportUseCase) {}

  @Post('stores/:storeId/imports')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'private, no-store')
  @intentHeader
  @ApiAcceptedResponse({ description: 'Catalog import accepted for validation' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object', required: ['businessId', 'format', 'file'],
      properties: {
        businessId: { type: 'string', format: 'uuid' },
        format: { type: 'string', enum: [...catalogTransferFormats] },
        sourceAccountKey: { type: 'string', maxLength: 96 },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseInterceptors(CatalogTransferUploadInterceptor, FileInterceptor('file', {
    limits: { fileSize: catalogTransferLimits.maxBytes + 1, fieldSize: 256, fields: 3, files: 1, parts: 5, headerPairs: 64 },
  }))
  prepare(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Body() input: PrepareCatalogImportDto,
    @UploadedFile() file: Express.Multer.File,
    @Req() request: AuthRequest,
  ) {
    return this.imports.prepare(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), input, file);
  }

  @Get('stores/:storeId/imports')
  @Header('Cache-Control', 'private, no-store')
  list(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.imports.list(actorReference(request.auth), query.businessId, storeId);
  }

  @Get('stores/:storeId/imports/:importId')
  @Header('Cache-Control', 'private, no-store')
  detail(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('importId', ParseUUIDPipe) importId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.imports.detail(actorReference(request.auth), query.businessId, storeId, importId);
  }

  @Get('stores/:storeId/imports/:importId/groups')
  @Header('Cache-Control', 'private, no-store')
  groups(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('importId', ParseUUIDPipe) importId: string,
    @Query() query: ListCatalogImportGroupsDto,
    @Req() request: AuthRequest,
  ) {
    return this.imports.groups(actorReference(request.auth), storeId, importId, query);
  }

  @Post('stores/:storeId/imports/:importId/confirm')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'private, no-store')
  @intentHeader
  @ApiAcceptedResponse({ description: 'The exact selected group set was confirmed' })
  confirm(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('importId', ParseUUIDPipe) importId: string,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Body() input: ConfirmCatalogImportDto,
    @Req() request: AuthRequest,
  ) {
    return this.imports.confirm(actorReference(request.auth), storeId, importId, ecommerceRequestKey(requestKey), input);
  }

  @Get('stores/:storeId/catalog-exports')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('X-Nodia-Catalog-Format', 'nodia_catalog_v1')
  @ApiProduces('text/csv')
  async catalog(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ExportCatalogDto,
    @Req() request: AuthRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const csv = await this.exports.catalog(actorReference(request.auth), storeId, query);
    if (csv.nextListing) response.setHeader('X-Nodia-Next-Listing', csv.nextListing);
    response.setHeader('X-Nodia-Catalog-Exported-At', csv.exportedAt);
    return csvAttachment(csv);
  }

  @Get('stores/:storeId/imports/:importId/products-csv')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiProduces('text/csv')
  async products(
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('importId', ParseUUIDPipe) importId: string,
    @Query() query: ReadEcommerceStoreQueryDto,
    @Req() request: AuthRequest,
  ) {
    const csv = await this.exports.products(actorReference(request.auth), query.businessId, storeId, importId);
    return csvAttachment(csv);
  }
}

function csvAttachment({ lines, filename }: { lines: string[]; filename: string }) {
  function* records() {
    for (const line of lines) yield Buffer.from(line + '\n', 'utf8');
  }
  return new StreamableFile(Readable.from(records(), { objectMode: false }), {
    type: 'text/csv; charset=utf-8', disposition: `attachment; filename="${filename}"`,
  });
}
