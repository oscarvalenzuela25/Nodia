import {
  Body, Controller, Get, Header, Headers, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query, Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import {
  EcommerceStaffParamsDto, ListEcommerceStoreStaffDto, ListEcommerceStoreStaffResponseDto,
  MutateEcommerceAdminStoreDto, MutateEcommerceStoreStaffResponseDto, ReadEcommerceAdminStoreDto,
  SetEcommerceReferenceActivationDto, SetEcommerceReferenceActivationResponseDto,
  TransitionEcommerceStoreDto, UpdateEcommerceStoreSettingsDto, UpdateEcommerceStoreStaffDto,
} from './dto/ecommerce-store-admin.dto.js';
import { ReadEcommerceStoreQueryDto } from './dto/ecommerce-store.dto.js';
import { ecommerceRequestKey } from './ecommerce-command.js';
import { EcommerceStoreAdminUseCase } from './use-case/ecommerce-store-admin.use-case.js';

const Intent = ApiHeader({
  name: 'Idempotency-Key',
  required: true,
  description: 'UUID v4 of the exact administrative command',
  schema: { type: 'string', format: 'uuid' },
});

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce')
export class EcommerceStoreAdminController {
  constructor(private readonly admin: EcommerceStoreAdminUseCase) {}

  @Get('stores/:storeId')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: ReadEcommerceAdminStoreDto })
  read(
    @Query() query: ReadEcommerceStoreQueryDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.admin.read(actorReference(request.auth), query.businessId, storeId);
  }

  @Patch('stores/:storeId')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiOkResponse({ type: MutateEcommerceAdminStoreDto })
  update(
    @Body() body: UpdateEcommerceStoreSettingsDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.admin.update(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), body);
  }

  @Post('stores/:storeId/transitions')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiOkResponse({ type: MutateEcommerceAdminStoreDto })
  transition(
    @Body() body: TransitionEcommerceStoreDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.admin.transition(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), body);
  }

  @Put('stores/:storeId/reference-activation')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiOkResponse({ type: SetEcommerceReferenceActivationResponseDto })
  setReferenceActivation(
    @Body() body: SetEcommerceReferenceActivationDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.admin.setReferenceActivation(actorReference(request.auth), storeId, ecommerceRequestKey(requestKey), body);
  }

  @Get('stores/:storeId/staff')
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: ListEcommerceStoreStaffResponseDto })
  staff(
    @Query() query: ListEcommerceStoreStaffDto,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Req() request: AuthRequest,
  ) {
    return this.admin.listStaff(actorReference(request.auth), storeId, query);
  }

  @Put('stores/:storeId/staff/:userId')
  @Header('Cache-Control', 'private, no-store')
  @Intent
  @ApiOkResponse({ type: MutateEcommerceStoreStaffResponseDto })
  updateStaff(
    @Body() body: UpdateEcommerceStoreStaffDto,
    @Param() params: EcommerceStaffParamsDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.admin.updateStaff(actorReference(request.auth), params, ecommerceRequestKey(requestKey), body);
  }
}
