import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiGenerationModule } from '../ai-generation/ai-generation.module.js';
import { NodiaAiAdapterTransport } from '../nodia-ai-adapter/nodia-ai-adapter.service.js';
import { NodiaAiRuntimePolicyModule } from '../nodia-ai-runtime/config/runtime-policy.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { NodiaAiJournalModule } from '../nodia-ai-recovery/nodia-ai-journal.module.js';
import { CodexRuntimeModule } from '../common/ai/codex/codex-runtime.module.js';
import { CodexRuntimeService } from '../common/ai/codex/codex-runtime.service.js';
import { CodexChatRuntime } from '../common/ai/codex/codex-chat-runtime.js';
import { NodiaCvCodexSelection } from './agentic/nodia-cv-codex-selection.js';
import { NodiaCvCodexTransport } from './agentic/nodia-cv-codex-transport.js';
import { NodiaCvGeminiTransport } from './agentic/nodia-cv-gemini-transport.js';
import { NodiaCvProfileCreateReceiptEntity } from './entities/nodia-cv-profile-create-receipt.entity.js';
import { NodiaCvLinkedInContentEntity } from './entities/nodia-cv-linkedin-content.entity.js';
import { NodiaCvProfileEntity } from './entities/nodia-cv-profile.entity.js';
import { NodiaCvProfilesController } from './nodia-cv-profiles.controller.js';
import { NodiaCvProfilesService } from './nodia-cv-profiles.service.js';
import { NodiaCvProfilesUseCase } from './use-case/nodia-cv-profiles.use-case.js';
import { NodiaCvLinkedInGenerationsController } from './nodia-cv-linkedin-generations.controller.js';
import { NodiaCvLinkedInGenerationsUseCase } from './use-case/nodia-cv-linkedin-generations.use-case.js';
import { NodiaCvGenerationsController } from './nodia-cv-generations.controller.js';
import { NodiaCvGenerationScope } from './nodia-cv-generation-scope.service.js';
import { NodiaCvGenerationStore } from './nodia-cv-generation.store.js';
import { NodiaCvGenerationWorker } from './nodia-cv-generation.worker.js';
import { NodiaCvSelectionService } from './nodia-cv-selection.service.js';
import { NodiaCvGenerationsUseCase } from './use-case/nodia-cv-generations.use-case.js';
import { NodiaCvPdfVersionsController } from './nodia-cv-pdf-versions.controller.js';
import { NodiaCvPublicVersionsController } from './nodia-cv-public-versions.controller.js';
import { ReadNodiaCvPublicVersionUseCase } from './use-case/read-nodia-cv-public-version.use-case.js';
import { NodiaCvPdfVersionsStore } from './nodia-cv-pdf-versions.store.js';
import {
  NODIA_CV_PUBLIC_PDF_RENDERER,
  NodiaCvPdfRenderer,
} from './pdf/nodia-cv-pdf-renderer.service.js';
import { NodiaCvPdfVersionsUseCase } from './use-case/nodia-cv-pdf-versions.use-case.js';

@Module({
  imports: [
    AuthorizationModule,
    AiGenerationModule,
    NodiaAiJournalModule,
    NodiaAiRuntimePolicyModule,
    CodexRuntimeModule,
    TypeOrmModule.forFeature([
      NodiaCvProfileEntity,
      NodiaCvLinkedInContentEntity,
      NodiaCvProfileCreateReceiptEntity,
    ]),
  ],
  controllers: [
    NodiaCvProfilesController,
    NodiaCvGenerationsController,
    NodiaCvLinkedInGenerationsController,
    NodiaCvPdfVersionsController,
    NodiaCvPublicVersionsController,
  ],
  providers: [
    NodiaCvProfilesService,
    NodiaCvProfilesUseCase,
    NodiaAiAdapterTransport,
    NodiaCvGeminiTransport,
    NodiaCvCodexSelection,
    {
      provide: NodiaCvCodexTransport,
      inject: [NodiaCvCodexSelection, CodexRuntimeService, CodexChatRuntime],
      useFactory: (
        selection: NodiaCvCodexSelection,
        runtime: CodexRuntimeService,
        chat: CodexChatRuntime,
      ) => new NodiaCvCodexTransport(selection, runtime, chat.journal),
    },
    NodiaCvSelectionService,
    NodiaCvGenerationScope,
    NodiaCvGenerationStore,
    NodiaCvGenerationWorker,
    NodiaCvGenerationsUseCase,
    NodiaCvLinkedInGenerationsUseCase,
    NodiaCvPdfVersionsStore,
    NodiaCvPdfRenderer,
    { provide: NODIA_CV_PUBLIC_PDF_RENDERER, useClass: NodiaCvPdfRenderer },
    NodiaCvPdfVersionsUseCase,
    ReadNodiaCvPublicVersionUseCase,
  ],
})
export class NodiaCvModule {}
