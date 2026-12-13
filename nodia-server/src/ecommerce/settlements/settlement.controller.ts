import { Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Req,
  StreamableFile, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiAcceptedResponse, ApiBearerAuth, ApiBody, ApiConsumes, ApiHeader, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../../auth/types/auth.types.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { ReadEcommerceStoreQueryDto } from '../dto/ecommerce-store.dto.js';
import { FinancialReportQueryDto, FinancialSummaryDto } from '../dto/financial-report.dto.js';
import { ReconciliationQueryDto, ResolutionReceiptDto, ResolveReconciliationDto, SettlementAccountDto,
  SettlementAccountsDto, SettlementDetailDto, SettlementFileDto, SettlementPageDto, SettlementReceiptDto } from '../dto/settlement.dto.js';
import { ecommerceRequestKey } from '../ecommerce-command.js';
import { SettlementUseCase } from '../use-case/settlement.use-case.js';
import { SettlementUploadInterceptor } from './settlement-upload.interceptor.js';
import { statementLimits } from './statement.js';

const intent = ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } });
const privateCache = Header('Cache-Control', 'private, no-store');

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class SettlementController {
  constructor(private readonly settlements: SettlementUseCase) {}

  @Get('stores/:storeId/settlement-accounts')
  @privateCache @ApiOkResponse({ type: SettlementAccountsDto })
  accounts(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: ReadEcommerceStoreQueryDto) {
    return this.settlements.accounts(actorReference(request.auth), storeId.toLowerCase(), query.businessId);
  }

  @Post('stores/:storeId/settlement-imports')
  @privateCache @intent @HttpCode(202)
  @ApiAcceptedResponse({ type: SettlementReceiptDto })
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['connectionId', 'formatVersion', 'file'], properties: {
    connectionId: { type: 'string', format: 'uuid' }, formatVersion: { type: 'string' },
    file: { type: 'string', format: 'binary' },
  } } })
  @UseInterceptors(SettlementUploadInterceptor, FileInterceptor('file', {
    limits: { fileSize: statementLimits.maxBytes + 1, files: 1, fields: 2, parts: 4, fieldSize: 128, headerPairs: 64 },
  }))
  admit(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') key: string | undefined, @Query() query: SettlementAccountDto,
    @Body() body: SettlementFileDto, @UploadedFile() file: Express.Multer.File) {
    return this.settlements.admit(actorReference(request.auth), storeId.toLowerCase(), ecommerceRequestKey(key), query, body, file);
  }

  @Get('stores/:storeId/settlement-imports')
  @privateCache
  list(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string, @Query() query: SettlementPageDto) {
    return this.settlements.list(actorReference(request.auth), storeId.toLowerCase(), query);
  }

  @Get('stores/:storeId/settlement-imports/:importId')
  @privateCache
  detail(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('importId', ParseUUIDPipe) importId: string, @Query() query: SettlementDetailDto) {
    return this.settlements.detail(actorReference(request.auth), storeId.toLowerCase(), importId.toLowerCase(), query);
  }

  @Get('stores/:storeId/reconciliation/cases')
  @privateCache
  cases(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string, @Query() query: ReconciliationQueryDto) {
    return this.settlements.cases(actorReference(request.auth), storeId.toLowerCase(), query);
  }

  @Post('stores/:storeId/reconciliation/cases/:caseId/resolve')
  @privateCache @intent @HttpCode(200)
  @ApiOkResponse({ type: ResolutionReceiptDto })
  resolve(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Param('caseId', ParseUUIDPipe) caseId: string, @Headers('idempotency-key') key: string | undefined,
    @Body() body: ResolveReconciliationDto) {
    return this.settlements.resolve(actorReference(request.auth), storeId.toLowerCase(), caseId.toLowerCase(),
      ecommerceRequestKey(key), body);
  }

  @Get('stores/:storeId/reports/financial-summary')
  @privateCache @ApiOkResponse({ type: FinancialSummaryDto })
  summary(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string, @Query() query: FinancialReportQueryDto) {
    return this.settlements.summary(actorReference(request.auth), storeId.toLowerCase(), query);
  }

  @Get('stores/:storeId/reports/financial-export')
  @privateCache @ApiProduces('text/csv')
  @Header('X-Content-Type-Options', 'nosniff')
  async export(@Req() request: AuthRequest, @Param('storeId', ParseUUIDPipe) storeId: string,
    @Query() query: FinancialReportQueryDto) {
    const csv = await this.settlements.csv(actorReference(request.auth), storeId.toLowerCase(), query);
    return new StreamableFile(Buffer.from(csv), {
      type: 'text/csv; charset=utf-8', disposition: 'attachment; filename="financial-report.csv"',
    });
  }
}
