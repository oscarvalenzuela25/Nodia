import {
  Body,
  Controller,
  Header,
  Post,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { AuthRequest } from '../auth/types/auth.types.js';
import { actorReference } from '../authorization/authority-transaction.js';
import { ImportFlashcardSetDto } from './dto/teacher-flashcards.dto.js';
import { flashcardBulkImportMediaType } from './teacher-flashcard-bulk-import.contract.js';
import { TeacherFlashcardBulkImportInterceptor } from './teacher-flashcard-bulk-import.interceptor.js';
import { TeacherFlashcardSetImportUseCase } from './use-case/teacher-flashcard-set-import.use-case.js';

@ApiTags('Teacher')
@Controller('teacher/flashcards/imports/sets')
export class TeacherFlashcardSetImportController {
  constructor(private readonly importer: TeacherFlashcardSetImportUseCase) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  importSet(@Req() request: AuthRequest, @Body() body: ImportFlashcardSetDto) {
    return this.importer.execute(actorReference(request.auth), body);
  }

  @Post('bulk')
  @Header('Cache-Control', 'no-store')
  @ApiConsumes(flashcardBulkImportMediaType)
  @ApiBody({ type: ImportFlashcardSetDto })
  @UseInterceptors(TeacherFlashcardBulkImportInterceptor)
  importBulkSet(@Req() request: AuthRequest) {
    return this.importer.execute(
      actorReference(request.auth),
      request.body,
      'bulk',
    );
  }
}
