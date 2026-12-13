import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiGoneResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import { PrepareNodiaCvApplicationDocumentDto } from './dto/nodia-cv-application-document.dto.js';
import {
  CopyNodiaCvVersionDto,
  ListNodiaCvVersionsDto,
  NodiaCvNextVersionNumberDto,
  NodiaCvPreparedPdfDto,
  NodiaCvSavedPreviewDto,
  NodiaCvSavedVersionDto,
  NodiaCvVersionDetailDto,
  NodiaCvContentRevisionDto,
  NodiaCvVersionContentDto,
  NodiaCvVersionLanguageDto,
  NodiaCvVersionPublicationDto,
  NodiaCvVersionRequestDto,
  NodiaCvVersionPageDto,
  NodiaCvVersionSummaryDto,
  PrepareNodiaCvPdfDto,
  PreviewNodiaCvVersionDto,
  RenameNodiaCvVersionDto,
  ReplaceNodiaCvVersionDto,
  SaveNodiaCvVersionDto,
  UpdateNodiaCvVersionMarkdownDto,
} from './dto/nodia-cv-pdf-version.dto.js';
import { serveCvPdf } from './pdf/nodia-cv-pdf-http.js';
import { NodiaCvPdfVersionsUseCase } from './use-case/nodia-cv-pdf-versions.use-case.js';

const uuid = new ParseUUIDPipe({ version: '4' });
const privateResponse = 'private, no-store';
const binarySchema = { type: 'string', format: 'binary' };

@ApiTags('Nodia CV')
@Controller('nodia-cv')
export class NodiaCvPdfVersionsController {
  constructor(private readonly pdfVersions: NodiaCvPdfVersionsUseCase) {}

  @Post('drafts/:id/pdf')
  @HttpCode(200)
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvPreparedPdfDto })
  @ApiConflictResponse({
    description: 'Draft revision changed or is not ready.',
  })
  @ApiGoneResponse({ description: 'Draft has expired.' })
  prepare(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Body() input: PrepareNodiaCvPdfDto,
  ) {
    return this.pdfVersions.prepare(actorReference(request.auth), id, input);
  }

  @Get('drafts/:id/pdf/:artifactId')
  @Header('Cache-Control', privateResponse)
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    schema: binarySchema,
    description: 'Private bytes used for the draft diagnostics.',
  })
  @ApiNotFoundResponse()
  @ApiGoneResponse({ description: 'Draft has expired.' })
  async draftPdf(
    @Req() request: AuthRequest,
    @Res({ passthrough: true }) response: Response,
    @Param('id', uuid) id: string,
    @Param('artifactId', uuid) artifactId: string,
  ) {
    return serveCvPdf(
      response,
      await this.pdfVersions.draftPdf(
        actorReference(request.auth),
        id,
        artifactId,
      ),
    );
  }

  @Get('versions')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvVersionPageDto })
  list(@Req() request: AuthRequest, @Query() query: ListNodiaCvVersionsDto) {
    return this.pdfVersions.list(actorReference(request.auth), query);
  }

  @Get('versions/next-number')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvNextVersionNumberDto })
  nextNumber(@Req() request: AuthRequest) {
    return this.pdfVersions.nextNumber(actorReference(request.auth));
  }

  @Post('drafts/:id/application-documents/pdf')
  @HttpCode(200)
  @Header('Cache-Control', privateResponse)
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    schema: binarySchema,
    description: 'Private, single-page application document.',
  })
  @ApiConflictResponse({
    description: 'Draft revision changed or is not ready.',
  })
  @ApiGoneResponse({ description: 'Draft has expired.' })
  async applicationDocumentPdf(
    @Req() request: AuthRequest,
    @Res({ passthrough: true }) response: Response,
    @Param('id', uuid) id: string,
    @Body() input: PrepareNodiaCvApplicationDocumentDto,
  ) {
    const pdf = await this.pdfVersions.applicationDocumentPdf(
      actorReference(request.auth),
      id,
      input,
    );
    return serveCvPdf(response, pdf);
  }

  @Get('versions/:id')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvVersionDetailDto })
  @ApiNotFoundResponse()
  detail(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Query() input: NodiaCvVersionLanguageDto,
  ) {
    return this.pdfVersions.detail(actorReference(request.auth), id, input.language);
  }

  @Patch('versions/:id')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvVersionSummaryDto })
  @ApiConflictResponse({ description: 'A saved CV already has this name.' })
  @ApiNotFoundResponse()
  rename(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Body() input: RenameNodiaCvVersionDto,
  ) {
    return this.pdfVersions.rename(actorReference(request.auth), id, input.name);
  }

  @Get('versions/:id/preview')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvSavedPreviewDto })
  @ApiNotFoundResponse()
  preview(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Query() input: PreviewNodiaCvVersionDto,
  ) {
    return this.pdfVersions.preview(actorReference(request.auth), id, input.template, input.language);
  }

  @Get('versions/:id/content')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvVersionContentDto })
  content(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Query() input: NodiaCvVersionLanguageDto,
  ) {
    return this.pdfVersions.content(actorReference(request.auth), id, input.language);
  }

  @Patch('versions/:id/content')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvVersionDetailDto })
  updateContent(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Body() input: UpdateNodiaCvVersionMarkdownDto,
  ) {
    return this.pdfVersions.updateMarkdown(actorReference(request.auth), id, input);
  }

  @Post('versions/:id/replace')
  @HttpCode(200)
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvVersionDetailDto })
  replace(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Body() input: ReplaceNodiaCvVersionDto,
  ) {
    return this.pdfVersions.replace(actorReference(request.auth), id, input);
  }

  @Post('versions/:id/duplicate')
  @Header('Cache-Control', privateResponse)
  @ApiCreatedResponse({ type: NodiaCvVersionDetailDto })
  duplicate(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Body() input: NodiaCvVersionRequestDto,
  ) {
    return this.pdfVersions.duplicate(actorReference(request.auth), id, input.request_key);
  }

  @Post('versions/:id/sync')
  @HttpCode(200)
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvVersionDetailDto })
  sync(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Body() input: NodiaCvContentRevisionDto,
  ) {
    return this.pdfVersions.sync(actorReference(request.auth), id, input.content_revision);
  }

  @Patch('versions/:id/publication')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ type: NodiaCvVersionDetailDto })
  setPublication(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Body() input: NodiaCvVersionPublicationDto,
  ) {
    return this.pdfVersions.setPublication(actorReference(request.auth), id, input);
  }

  @Post('versions/:id/draft-copy')
  @HttpCode(200)
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({
    description: 'An independent editable copy of the saved CV.',
  })
  @ApiConflictResponse({
    description: 'The request key has already been used.',
  })
  @ApiGoneResponse({ description: 'The previously created copy has expired.' })
  @ApiNotFoundResponse()
  copy(
    @Req() request: AuthRequest,
    @Param('id', uuid) id: string,
    @Body() input: CopyNodiaCvVersionDto,
  ) {
    return this.pdfVersions.copy(actorReference(request.auth), id, input);
  }

  @Get('versions/:id/pdf')
  @Header('Cache-Control', privateResponse)
  @ApiProduces('application/pdf')
  @ApiOkResponse({
    schema: binarySchema,
    description: 'Private bytes of the saved version.',
  })
  @ApiNotFoundResponse()
  async versionPdf(
    @Req() request: AuthRequest,
    @Res({ passthrough: true }) response: Response,
    @Param('id', uuid) id: string,
    @Query() input: NodiaCvVersionLanguageDto,
  ) {
    return serveCvPdf(
      response,
      await this.pdfVersions.versionPdf(actorReference(request.auth), id, input.language),
    );
  }

  @Post('versions')
  @Header('Cache-Control', privateResponse)
  @ApiCreatedResponse({ type: NodiaCvSavedVersionDto })
  @ApiConflictResponse({
    description:
      'The draft or digest changed, a name conflicts, or the request key belongs to a different save.',
  })
  @ApiGoneResponse({ description: 'Draft has expired.' })
  save(@Req() request: AuthRequest, @Body() input: SaveNodiaCvVersionDto) {
    return this.pdfVersions.save(actorReference(request.auth), input);
  }

  @Delete('versions/:id')
  @HttpCode(204)
  @Header('Cache-Control', privateResponse)
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Req() request: AuthRequest, @Param('id', uuid) id: string) {
    return this.pdfVersions.remove(actorReference(request.auth), id);
  }
}
