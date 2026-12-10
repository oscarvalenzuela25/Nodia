import { Body, Controller, Get, Header, Headers, Param, Put, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import {
  CategoryAssignmentQueryDto,
  CategoryAssignmentTargetDto,
  ReadCategoryAssignmentResponseDto,
  ReplaceCategoryAssignmentDto,
  ReplaceCategoryAssignmentResponseDto,
} from './dto/category-assignment.dto.js';
import { ecommerceRequestKey } from './ecommerce-command.js';
import { CategoryAssignmentUseCase } from './use-case/category-assignment.use-case.js';

@ApiTags('Ecommerce')
@ApiBearerAuth()
@Controller('ecommerce/businesses/:businessId/products/:productId/category-assignment')
export class CategoryAssignmentController {
  constructor(private readonly assignment: CategoryAssignmentUseCase) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOkResponse({ type: ReadCategoryAssignmentResponseDto })
  read(
    @Param() target: CategoryAssignmentTargetDto,
    @Query() query: CategoryAssignmentQueryDto,
    @Req() request: AuthRequest,
  ) {
    return this.assignment.read(actorReference(request.auth), target, query);
  }

  @Put()
  @Header('Cache-Control', 'private, no-store')
  @ApiHeader({ name: 'Idempotency-Key', required: true, schema: { type: 'string', format: 'uuid' } })
  @ApiOkResponse({ type: ReplaceCategoryAssignmentResponseDto })
  replace(
    @Param() target: CategoryAssignmentTargetDto,
    @Body() input: ReplaceCategoryAssignmentDto,
    @Headers('idempotency-key') requestKey: string | undefined,
    @Req() request: AuthRequest,
  ) {
    return this.assignment.replace(
      actorReference(request.auth),
      target,
      input,
      ecommerceRequestKey(requestKey),
    );
  }
}
