import {
  BadRequestException, Body, Controller, Delete, Get, Header, HttpCode,
  HttpStatus, Param, Patch, Post, Query, Req, Res, StreamableFile,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import { assertCashFields } from '../business-cash/policies/cash-category.policy.js';
import { MAX_OCR_DRAFT_BYTES } from './dto/invoice-ocr-draft.dto.js';
import { MAX_INVOICE_FILE_BYTES } from './invoice-file-validation.js';
import { InvoiceOcrDraftsUseCase } from './use-case/invoice-ocr-drafts.use-case.js';
import { SaveCashInvoiceUseCase } from './use-case/save-cash-invoice.use-case.js';

const noStore = 'private, no-store';

@Controller('businesses/:businessId/ocr-drafts')
export class InvoiceOcrDraftsController {
  constructor(
    private readonly drafts: InvoiceOcrDraftsUseCase,
    private readonly invoices: SaveCashInvoiceUseCase,
  ) {}

  @Get()
  @Header('Cache-Control', noStore)
  list(@Param('businessId') businessId: string, @Query() query: unknown, @Req() request: AuthRequest) {
    return this.drafts.list(businessId, query, actorReference(request.auth));
  }

  @Get(':id')
  @Header('Cache-Control', noStore)
  detail(@Param('businessId') businessId: string, @Param('id') id: string, @Req() request: AuthRequest) {
    return this.drafts.detail(businessId, id, actorReference(request.auth));
  }

  @Get(':id/file')
  @Header('Cache-Control', noStore)
  @Header('X-Content-Type-Options', 'nosniff')
  async file(
    @Param('businessId') businessId: string, @Param('id') id: string,
    @Query('version') version: unknown, @Req() request: AuthRequest,
  ) {
    const file = await this.drafts.file(businessId, id, version, actorReference(request.auth));
    return new StreamableFile(file.buffer, { type: file.mime_type, disposition: 'attachment' });
  }

  @Post()
  @Header('Cache-Control', noStore)
  @UseInterceptors(FileInterceptor('file', {
    limits: {
      fileSize: MAX_INVOICE_FILE_BYTES, fieldSize: MAX_OCR_DRAFT_BYTES,
      fieldNameSize: 32, files: 1, fields: 1, parts: 2,
    },
  }))
  create(
    @Param('businessId') businessId: string, @Body() form: unknown,
    @UploadedFile() file: Express.Multer.File | undefined, @Req() request: AuthRequest,
  ) {
    assertCashFields(form, ['command']);
    if (!file || !request.is('multipart/form-data'))
      throw new BadRequestException('business:cash_invalid_command');
    return this.drafts.create(businessId, form.command, file, actorReference(request.auth));
  }

  @Patch(':id')
  @Header('Cache-Control', noStore)
  update(
    @Param('businessId') businessId: string, @Param('id') id: string,
    @Body() body: unknown, @Req() request: AuthRequest,
  ) {
    return this.drafts.update(businessId, id, body, actorReference(request.auth));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', noStore)
  remove(
    @Param('businessId') businessId: string, @Param('id') id: string,
    @Query() query: unknown, @Req() request: AuthRequest,
  ) {
    assertCashFields(query, ['request_key', 'version']);
    return this.drafts.remove(businessId, id, query.request_key, query.version, actorReference(request.auth));
  }

  @Post(':id/confirm')
  @Header('Cache-Control', noStore)
  async confirm(
    @Param('businessId') businessId: string, @Param('id') id: string,
    @Body() body: unknown, @Req() request: AuthRequest, @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.invoices.confirmOcrDraft(businessId, id, body, actorReference(request.auth));
    if (result.status === 'processing') response.status(HttpStatus.ACCEPTED);
    return result;
  }
}
