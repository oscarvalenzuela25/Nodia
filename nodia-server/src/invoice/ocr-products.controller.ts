import { Body, Controller, Header, HttpStatus, Param, Post, Req, Res } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import { SaveOcrProductUseCase } from './use-case/save-ocr-product.use-case.js';

@ApiTags('OCR products')
@Controller('businesses/:businessId/ocr-products')
export class OcrProductsController {
  constructor(private readonly saveProduct: SaveOcrProductUseCase) {}

  @Post()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'Save one reviewed OCR product' })
  @ApiBody({
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['request_key', 'provider_id', 'item'],
      properties: {
        request_key: { type: 'string', format: 'uuid' },
        provider_id: { type: 'string', pattern: '^[1-9][0-9]{0,18}$' },
        item: {
          type: 'object',
          required: ['kind', 'line'],
          properties: {
            kind: { type: 'string', enum: ['create', 'update', 'manual_match'] },
            line: { type: 'object' },
          },
        },
        draft: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'version', 'row_key'],
          properties: {
            id: { type: 'string', format: 'uuid' },
            version: { type: 'integer', minimum: 1 },
            row_key: { type: 'string', description: 'Row identifier from the saved draft' },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Product saved and submitted draft row removed' })
  @ApiResponse({ status: 202, description: 'The same request is still processing' })
  @ApiResponse({ status: 409, description: 'The review is stale or conflicts with the catalog' })
  async save(
    @Param('businessId') businessId: string, @Body() body: unknown,
    @Req() request: AuthRequest, @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.saveProduct.execute(businessId, body, actorReference(request.auth));
    if (result.status === 'processing') response.status(HttpStatus.ACCEPTED);
    return result;
  }
}
