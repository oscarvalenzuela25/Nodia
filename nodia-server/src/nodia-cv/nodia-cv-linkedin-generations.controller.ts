import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiConflictResponse,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { actorReference } from '../authorization/authority-transaction.js';
import type { Response } from 'express';
import type { AuthRequest } from '../auth/types/auth.types.js';
import {
  StartNodiaCvLinkedInGenerationDto,
  StartNodiaCvLinkedInTranslationDto,
} from './dto/nodia-cv-linkedin-generation.dto.js';
import { NodiaCvLinkedInGenerationsUseCase } from './use-case/nodia-cv-linkedin-generations.use-case.js';

const privateResponse = 'private, no-store';
const uuid = new ParseUUIDPipe({ version: '4' });

@ApiTags('Nodia CV')
@Controller('nodia-cv')
export class NodiaCvLinkedInGenerationsController {
  constructor(
    private readonly generations: NodiaCvLinkedInGenerationsUseCase,
  ) {}

  @Get('linkedin-generation-prompts')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({
    description: 'Versioned editorial prompts for LinkedIn headline and about.',
  })
  prompts(@Req() request: AuthRequest) {
    return this.generations.prompts(actorReference(request.auth));
  }

  @Post('profiles/:id/linkedin-generations')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', privateResponse)
  @ApiAcceptedResponse({
    description: 'Idempotent LinkedIn generation receipt.',
  })
  @ApiConflictResponse({
    description: 'Prompt version, profile revision or request key has changed.',
  })
  @ApiNotFoundResponse()
  start(
    @Req() request: AuthRequest,
    @Param('id', uuid) profileId: string,
    @Body() input: StartNodiaCvLinkedInGenerationDto,
  ) {
    return this.generations.start(
      actorReference(request.auth),
      profileId,
      input,
    );
  }

  @Get('profiles/:id/linkedin-generations/current')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({
    description:
      'Latest available LinkedIn receipt in this profile and session, or null.',
  })
  @ApiNotFoundResponse()
  async current(
    @Req() request: AuthRequest,
    @Param('id', uuid) profileId: string,
    @Res() response: Response,
  ) {
    const receipt = await this.generations.current(
      actorReference(request.auth),
      profileId,
    );
    response.json(receipt);
  }

  @Get('profiles/:id/linkedin-generations/requests/:key')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({
    description:
      'LinkedIn receipt scoped to this profile and session by request key.',
  })
  @ApiGoneResponse()
  @ApiNotFoundResponse()
  statusByRequest(
    @Req() request: AuthRequest,
    @Param('id', uuid) profileId: string,
    @Param('key', uuid) key: string,
  ) {
    return this.generations.status(actorReference(request.auth), profileId, {
      key,
    });
  }

  @Get('profiles/:id/linkedin-generations/:generationId')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({
    description:
      'LinkedIn receipt scoped to this profile and session by generation ID.',
  })
  @ApiGoneResponse()
  @ApiNotFoundResponse()
  status(
    @Req() request: AuthRequest,
    @Param('id', uuid) profileId: string,
    @Param('generationId', uuid) id: string,
  ) {
    return this.generations.status(actorReference(request.auth), profileId, {
      id,
    });
  }

  @Post('profiles/:id/linkedin-translations')
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', privateResponse)
  @ApiAcceptedResponse({ description: 'Idempotent LinkedIn translation receipt.' })
  @ApiConflictResponse({ description: 'Profile, content revision, or request key has changed.' })
  @ApiNotFoundResponse()
  translate(
    @Req() request: AuthRequest,
    @Param('id', uuid) profileId: string,
    @Body() input: StartNodiaCvLinkedInTranslationDto,
  ) {
    return this.generations.translate(actorReference(request.auth), profileId, input);
  }

  @Get('profiles/:id/linkedin-translations/current')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ description: 'Latest accessible translation receipt, or null.' })
  @ApiNotFoundResponse()
  async currentTranslation(
    @Req() request: AuthRequest,
    @Param('id', uuid) profileId: string,
    @Res() response: Response,
  ) {
    const receipt = await this.generations.translation(actorReference(request.auth), profileId);
    response.json(receipt);
  }

  @Get('profiles/:id/linkedin-translations/requests/:key')
  @Header('Cache-Control', privateResponse)
  @ApiOkResponse({ description: 'Translation receipt scoped to profile and session by request key.' })
  @ApiGoneResponse()
  @ApiNotFoundResponse()
  translationByRequest(
    @Req() request: AuthRequest,
    @Param('id', uuid) profileId: string,
    @Param('key', uuid) key: string,
  ) {
    return this.generations.translation(actorReference(request.auth), profileId, { key });
  }
}
