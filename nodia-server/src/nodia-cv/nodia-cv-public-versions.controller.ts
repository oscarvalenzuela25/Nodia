import { Controller, Get, Header, Param, ParseUUIDPipe, Query, Res } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../auth/auth.guard.js';
import {
  NodiaCvPublicPdfQueryDto,
  NodiaCvPublicVersionDto,
  NodiaCvVersionLanguageDto,
} from './dto/nodia-cv-pdf-version.dto.js';
import { serveCvPdf } from './pdf/nodia-cv-pdf-http.js';
import { ReadNodiaCvPublicVersionUseCase } from './use-case/read-nodia-cv-public-version.use-case.js';

const slug = new ParseUUIDPipe({ version: '4' });

@ApiTags('Nodia CV')
@Controller('nodia-cv/public')
export class NodiaCvPublicVersionsController {
  constructor(private readonly versions: ReadNodiaCvPublicVersionUseCase) {}

  @Get(':slug')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex')
  @ApiOkResponse({ type: NodiaCvPublicVersionDto })
  @ApiNotFoundResponse()
  read(@Param('slug', slug) id: string, @Query() input: NodiaCvVersionLanguageDto) {
    return this.versions.read(id, input.language);
  }

  @Get(':slug/pdf')
  @Public()
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Robots-Tag', 'noindex')
  @ApiProduces('application/pdf')
  @ApiOkResponse({ schema: { type: 'string', format: 'binary' } })
  @ApiNotFoundResponse()
  async pdf(
    @Res({ passthrough: true }) response: Response,
    @Param('slug', slug) id: string,
    @Query() input: NodiaCvPublicPdfQueryDto,
  ) {
    return serveCvPdf(response, await this.versions.pdf(id, input));
  }
}
