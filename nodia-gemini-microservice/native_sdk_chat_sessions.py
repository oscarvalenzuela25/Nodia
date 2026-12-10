"""Private worker channel and durable ownership for Gemini SDK chat."""

from __future__ import annotations

import asyncio
from collections.abc import Mapping
from dataclasses import dataclass, field
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import stat
import sys
from typing import Annotated, Literal, get_args
from uuid import UUID, uuid4

from fastapi import FastAPI, Path as ApiPath
from loguru import logger
from pydantic import Field, field_validator, model_validator

from attachment_inspector import AttachmentInspector
from native_attempts import AcknowledgeAttempt, NativeAttemptLedger, NativeAttemptProof, NativeTerminalReply, ReconcileAttempt
from native_attachments import NativeAttachment, materialize, probe_answer_hash
from native_sdk_chat_owner import Action, MAX_HOST_FRAME, SdkChatProcessOwner, write_private_record
from private_state_json import read_private_json
from profile_admission import ProfileAdmission, ProfileReservation
from sdk_chat_contract import (
    MAX_DISPATCHES, MAX_SDK_START_BYTES, MAX_TOOL_BYTES, PRODUCT_CATALOG_TOOLS,
    SdkAttachmentMediaType, SdkChatExecuteRequest, SdkChatSelection, SdkChatToolName, SdkChatToolProfile,
)
from sdk_chat_qualification import SdkAttachmentProbe, SdkAttachmentQualifications, SdkAttachmentScope
from service_errors import ServiceError
from teacher_sdk_owner import _private_directory
from teacher_sdk_policy import strict_json
from teacher_text_contract import Closed, Hex64, UuidString

ENGINE = "agentic"
PREFIX = "/nodia-ai/agentic/sdk"
SDK_PROFILE_ENV = "NODIA_GEMINI_CHAT_SDK_PROFILE"
MAX_EVENTS = 2 * MAX_DISPATCHES
_HEX32 = re.compile(r"^[0-9a-f]{32}$")
_HEX64 = re.compile(r"^[0-9a-f]{64}$")
ResourceKey = Annotated[str, Field(pattern=r"^gemini-profile:[0-9a-f]{64}$")]
SessionGeneration = Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]
MetadataAction = Literal["observe", "catalog"]
UnavailableReason = Literal[
    "runtime_unconfigured", "runtime_busy", "runtime_unavailable", "runtime_generation_changed",
    "session_required", "auth_unavailable", "catalog_unavailable", "model_unavailable", "unsupported_effort",
]
HostReason = Literal["observed", "unsupported_effort", "session_required", "auth_unavailable", "catalog_unavailable", "runtime_unavailable"]


def _fault(code: str, status: int = 409) -> ServiceError:
    return ServiceError(code, "No se pudo verificar la operación privada de Gemini SDK.", status)


def _canonical_uuid(value: str) -> str:
    try:
        parsed = UUID(value)
        if parsed.int and str(parsed) == value:
            return value
    except ValueError:
        pass
    raise _fault("invalid_attempt", 422)


def _encode(value: object, *, limit: int) -> bytes:
    try:
        raw = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()
        if len(raw) <= limit:
            return raw
    except (TypeError, ValueError, RecursionError):
        pass
    raise ValueError("JSON exceeds SDK channel policy")


class SdkChatStart(SdkChatExecuteRequest):
    attempt_id: UuidString
    resource_key: ResourceKey
    session_generation: SessionGeneration
    timeout_seconds: int = Field(ge=1, le=120)
    configuration_generation: Hex64 | None = None
    attachment_probe: SdkAttachmentProbe | None = None

    @model_validator(mode="after")
    def media_binding(self) -> "SdkChatStart":
        if self.attachments and self.configuration_generation is None:
            raise ValueError("attachment_configuration_required")
        if self.attachment_probe is not None and (
            len(self.attachments) != 1 or self.tool_profile != "business_reads" or self.tools
        ):
            raise ValueError("attachment_probe_invalid")
        return self

    def reference(self) -> ReconcileAttempt:
        return ReconcileAttempt(
            resource_key=self.resource_key, session_generation=self.session_generation,
            operation_ref=_canonical_uuid(self.attempt_id),
        )


class SdkChatObserve(SdkChatSelection):
    configuration_generation: Hex64 | None = None


class SdkObserveResponse(Closed):
    available: bool
    reason: UnavailableReason | None
    resource_key: ResourceKey | None
    session_generation: SessionGeneration | None
    supports_tools: bool
    attachment_media_types: list[SdkAttachmentMediaType] = Field(default_factory=list)


class _HostObservation(Closed):
    event: Literal["observation"]
    authenticated: bool | None
    model_present: bool | None
    effort_serializable: bool
    reason: HostReason
    generative: Literal[False]


class SdkCatalogModel(Closed):
    id: str = Field(min_length=1, max_length=1024, pattern=r"\S")
    display_name: str | None = Field(max_length=1024)


class SdkCatalogResponse(Closed):
    authenticated: bool | None
    models: list[SdkCatalogModel] = Field(max_length=512)
    reason: HostReason | UnavailableReason
    generative: Literal[False] = False

    @model_validator(mode="after")
    def authorize_discovery(self):
        if (
            len(self.models) != len({model.id for model in self.models})
            or (self.models and (self.authenticated is not True or self.reason != "observed"))
        ):
            raise ValueError("Invalid SDK catalog observation")
        return self


class SdkAttemptPoll(ReconcileAttempt):
    after: int = Field(ge=0, le=MAX_EVENTS)


class SdkAttemptReply(ReconcileAttempt):
    seq: int = Field(ge=1, le=MAX_EVENTS - 1)
    permit: Literal[True] | None = None
    result: dict[str, object] | None = None

    @field_validator("permit", mode="before")
    @classmethod
    def explicit_permit(cls, value: object) -> Literal[True]:
        if value is not True:
            raise ValueError("A permit must be affirmative")
        return True

    @model_validator(mode="after")
    def exactly_one_reply(self):
        if self.model_fields_set & {"permit", "result"} not in ({"permit"}, {"result"}):
            raise ValueError("One SDK reply required")
        if self.permit is not True and self.result is None:
            raise ValueError("An affirmative permit or result is required")
        if self.result is not None:
            _encode(self.result, limit=MAX_TOOL_BYTES)
        return self


class _PendingEvent(Closed):
    seq: int = Field(ge=1, le=MAX_EVENTS - 1)


class SdkDispatchEvent(_PendingEvent):
    kind: Literal["dispatch"]
    ordinal: int = Field(ge=1, le=MAX_DISPATCHES)


class SdkToolEvent(_PendingEvent):
    kind: Literal["tool_call"]
    call_id: str = Field(pattern=r"^[!-~]{1,512}$")
    name: SdkChatToolName
    arguments: dict[str, object]

    @field_validator("arguments")
    @classmethod
    def within_budget(cls, value: dict[str, object]) -> dict[str, object]:
        _encode(value, limit=MAX_TOOL_BYTES)
        return value

class SdkAnswerEvent(Closed):
    seq: int = Field(ge=1, le=MAX_EVENTS)
    kind: Literal["answer"] = "answer"
    text: str
    proof: NativeTerminalReply


class _HostTerminal(Closed):
    kind: Literal["terminal"]
    outcome: Literal["completed", "abandoned_unknown"]
    text: str | None
    provider_dispatches: int = Field(ge=0, le=MAX_DISPATCHES)
    known_child_closed: bool
    failure_code: str | None = Field(default=None, pattern=r"^[a-z][a-z0-9_]{0,63}$")

    @model_validator(mode="after")
    def verify_result(self):
        if self.outcome == "completed":
            if (
                not self.known_child_closed or not self.text or not self.text.strip()
                or len(self.text.encode()) > 32768 or self.failure_code is not None
            ):
                raise ValueError("SDK completion lacks output or closure")
        elif self.text is not None:
            raise ValueError("Unknown SDK outcome cannot carry an answer")
        return self


Event = SdkDispatchEvent | SdkToolEvent | SdkAnswerEvent
State = Literal["running", "completed", "unknown"]


class SdkAttemptState(Closed):
    attempt_id: UuidString
    state: State


class SdkEventsResponse(SdkAttemptState):
    events: list[Event]


class SdkReplyResponse(Closed):
    accepted: Literal[True] = True


class SdkAckResponse(Closed):
    acknowledged: Literal[True] = True


@dataclass(frozen=True)
class _Config:
    root: Path
    profile: Path
    manifest_sha256: str
    host: Path

    def command(self, action: Action) -> list[str]:
        return [
            str(self.root / "venv/bin/python3"), "-I", "-B", str(self.host), "--" + action,
            "--profile", str(self.profile), "--manifest", str(self.root / "runtime-manifest.json"),
            "--manifest-sha256", self.manifest_sha256,
        ]


def _configuration(env: Mapping[str, str], legacy_home: Path | None) -> _Config | None:
    profile_raw = env.get(SDK_PROFILE_ENV)
    root_raw = env.get("NODIA_TEACHER_SDK_ROOT")
    manifest = env.get("NODIA_TEACHER_SDK_MANIFEST_SHA256")
    if not profile_raw or not root_raw or manifest is None or not _HEX64.fullmatch(manifest):
        return None
    profile, root = Path(profile_raw), Path(root_raw)
    try:
        if not all(path.is_absolute() and path.resolve() == path for path in (profile, root)):
            return None
    except (OSError, RuntimeError, ValueError):
        return None
    if legacy_home is not None and (profile.is_relative_to(legacy_home) or legacy_home.is_relative_to(profile)):
        return None
    return _Config(root, profile, manifest, Path(__file__).with_name("sdk_chat_host.py"))


def _epoch(profile: Path) -> str | None:
    if os.name != "posix":
        return None
    path = profile / "session_epoch"
    try:
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
        with os.fdopen(os.open(path, flags), "rb") as source:
            info = os.fstat(source.fileno())
            if (
                not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_nlink != 1
                or info.st_mode & 0o077 or info.st_size > 64
            ):
                return None
            raw = source.read(65).decode("ascii").strip()
        return raw if _HEX32.fullmatch(raw) else None
    except (OSError, ValueError):
        return None


async def _read_frame(reader: asyncio.StreamReader) -> dict:
    raw = await reader.readline()
    if not raw.endswith(b"\n") or len(raw) > MAX_HOST_FRAME:
        raise ValueError("Invalid SDK channel frame")
    value = strict_json(raw)
    if not isinstance(value, dict):
        raise ValueError("SDK channel requires a JSON object")
    return value


async def _one_frame(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> dict:
    writer.close()
    value = await _read_frame(reader)
    if await reader.read(1):
        raise ValueError("Additional SDK metadata output")
    return value


def _resolved_business(result: dict) -> str | None:
    meta, rows = result.get("meta"), result.get("data")
    total = meta.get("total_items") if isinstance(meta, dict) else None
    if type(total) is not int or total < 0 or not isinstance(rows, list) or len(rows) > total:
        raise ValueError("Invalid business lookup result")
    if total != 1:
        return None
    value = rows[0].get("id") if len(rows) == 1 and isinstance(rows[0], dict) else None
    if not isinstance(value, str):
        raise ValueError("Unique business lookup lacks an identifier")
    return _canonical_uuid(value)


@dataclass
class _Job:
    reference: ReconcileAttempt
    reservation: ProfileReservation
    proof: NativeAttemptProof
    tool_profile: SdkChatToolProfile
    tool_names: frozenset[str]
    attachment_probe: tuple[SdkAttachmentScope, SdkAttachmentProbe] | None = None
    events: list[Event] = field(default_factory=list)
    replies: dict[int, str] = field(default_factory=dict)
    pending: asyncio.Future[bytes] | None = None
    task: asyncio.Task[None] | None = None
    started: asyncio.Event = field(default_factory=asyncio.Event)
    state: State = "running"


class NativeSdkChatSessions:
    def __init__(
        self, directory: Path, legacy_home: Path | None, env: Mapping[str, str], *,
        workdir: Path, owner: SdkChatProcessOwner | None = None,
    ):
        self.directory = directory
        self.legacy_home = legacy_home
        self.config = _configuration(env, legacy_home)
        self.profiles = ProfileAdmission(self.config.profile if self.config else None, directory / "profile_gate")
        self.owner = owner if owner is not None else SdkChatProcessOwner(directory / "owners", workdir)
        self.ledger = NativeAttemptLedger(directory / "attempts")
        self.retired = directory / "retired"
        self.attachments = SdkAttachmentQualifications(directory / "attachment_proofs", self._media_acknowledged)
        self.jobs: dict[str, _Job] = {}
        self.closing = False

    def _profile(self) -> _Config:
        config = self.config
        if self.closing or config is None:
            raise _fault("runtime_unconfigured", 503)
        try:
            _private_directory(config.profile)
            if self.legacy_home is not None:
                profile_info = config.profile.stat()
                for related in (self.legacy_home, self.legacy_home / "teacher_sdk"):
                    if related.exists() and os.path.samestat(profile_info, related.stat()):
                        raise _fault("runtime_unconfigured", 503)
            return config
        except (OSError, ValueError):
            raise _fault("session_required", 409) from None

    def _selection_generation(self) -> str | None:
        config = self._profile()
        epoch = _epoch(config.profile)
        if epoch is None:
            return None
        # The same credential epoch in a different SDK package never inherits an admission.
        return sha256((config.manifest_sha256 + ":" + epoch).encode()).hexdigest()[:32]

    def _validate_material(self) -> _Config:
        config = self._profile()
        if sys.platform != "linux":
            raise _fault("runtime_unavailable", 503)
        paths = (
            config.root, config.root / "runtime-manifest.json", config.root / "venv/bin/python3", config.host,
            self.owner.launcher, self.owner.launcher.with_name("teacher_sdk_launch.py"),
            config.host.with_name("sdk_chat_contract.py"), config.host.with_name("sdk_chat_guard.py"),
            config.host.with_name("sdk_chat_catalog.py"),
        )
        try:
            for index, path in enumerate(paths):
                info = path.lstat()
                if (
                    path.resolve() != path or info.st_uid != 0 or info.st_mode & 0o022
                    or not (stat.S_ISDIR(info.st_mode) if index == 0 else stat.S_ISREG(info.st_mode))
                ):
                    raise ValueError("Mutable SDK material")
            manifest = paths[1]
            if manifest.stat().st_size > 65536 or sha256(manifest.read_bytes()).hexdigest() != config.manifest_sha256:
                raise ValueError("Unverified SDK manifest")
        except (OSError, ValueError):
            raise _fault("runtime_unavailable", 503) from None
        return config

    def _prepare_journals(self) -> None:
        for path in (self.directory, self.directory / "attempts", self.directory / "profile_gate", self.retired, self.attachments.directory):
            path.mkdir(mode=0o700, exist_ok=True)
            _private_directory(path)

    @staticmethod
    def _args(reference: ReconcileAttempt, attempt: str, *, action: MetadataAction | None = None) -> dict[str, str]:
        marker = {**reference.model_dump(), "attempt_id": attempt}
        if action is not None:
            marker["metadata"] = action
        return marker

    def _identity(self) -> tuple[str, str]:
        resource = self.profiles.identity(ENGINE)
        if resource is None:
            raise _fault("runtime_unconfigured", 503)
        generation = self._selection_generation()
        if generation is None:
            raise _fault("session_required", 409)
        return resource, generation

    async def _metadata(self, action: MetadataAction, payload: bytes) -> tuple[dict, str, str]:
        config = self._validate_material()
        resource, generation = self._identity()
        reference = ReconcileAttempt(resource_key=resource, session_generation=generation, operation_ref=str(uuid4()))
        marker = self._args(reference, reference.operation_ref, action=action)
        self._prepare_journals()
        self._retire_metadata()
        async with self.profiles.observation(ENGINE, purpose="discovery" if action == "catalog" else "eligibility",
                                             timeout_seconds=18):
            if self._identity() != (resource, generation):
                raise _fault("runtime_generation_changed")
            self.owner.idle_root()
            self.profiles.arm_dispatch(ENGINE, marker)
            try:
                result = await self.owner.run(reference, action, config.command(action), payload + b"\n", 15, _one_frame)
            finally:
                closed = self.owner.closed_record(reference, action)
                if closed is None:
                    self.profiles.quarantine(ENGINE)
                else:
                    try:
                        self.profiles.resolve_current_dispatch(ENGINE, marker)
                        self.owner.forget(closed)
                    except (OSError, ValueError, ServiceError):
                        if self.profiles.read_dispatch_marker(ENGINE) == marker:
                            self.profiles.quarantine(ENGINE)
                        raise
            if self._identity() != (resource, generation):
                raise _fault("runtime_generation_changed")
            return result, resource, generation

    def _retire_metadata(self) -> None:
        marker = self.profiles.read_dispatch_marker(ENGINE)
        if marker is None or marker.get("metadata") not in ("observe", "catalog"):
            return
        body = {key: value for key, value in marker.items() if key not in ("metadata", "attempt_id")}
        reference = ReconcileAttempt.model_validate(body)
        if marker.get("attempt_id") != _canonical_uuid(reference.operation_ref):
            raise _fault("native_proof_mismatch")
        record = self.owner.closed_record(reference, marker["metadata"])
        if record is not None:
            self.profiles.reconcile_dispatch(ENGINE, marker)
            self.owner.forget(record)

    @staticmethod
    def _media_scope(command: SdkChatStart | SdkChatObserve, resource: str, generation: str,
                     media_type: SdkAttachmentMediaType) -> SdkAttachmentScope:
        return SdkAttachmentScope(model_id=command.model_id, effort_id=command.effort_id, resource_key=resource,
                                  session_generation=generation, configuration_generation=command.configuration_generation,
                                  media_type=media_type)

    def _media_acknowledged(self, request: AcknowledgeAttempt) -> bool:
        return (self._retired_receipt(request.operation_ref) == request
                and self.ledger.read(request.operation_ref) is None)

    async def observe(self, command: SdkChatObserve) -> SdkObserveResponse:
        resource, generation = None, None
        try:
            resource = self.profiles.identity(ENGINE)
            resource, generation = self._identity()
            raw, resource, generation = await self._metadata(
                "observe", command.model_dump_json(exclude={"configuration_generation"}).encode(),
            )
            result = _HostObservation.model_validate(raw)
        except (OSError, ValueError, ServiceError) as error:
            return SdkObserveResponse(
                available=False, reason=self._reason(error), resource_key=resource,
                session_generation=generation, supports_tools=False,
            )
        available = (
            result.authenticated is True and result.model_present is True
            and result.effort_serializable and result.reason == "observed"
        )
        reason = None if available else "model_unavailable" if result.reason == "observed" else result.reason
        observation = dict(
            available=available, reason=reason, resource_key=resource, session_generation=generation,
            supports_tools=available,
        )
        if command.configuration_generation is not None:
            observation["attachment_media_types"] = [mime for mime in get_args(SdkAttachmentMediaType)
                                                    if available and self.attachments.supports(
                                                        self._media_scope(command, resource, generation, mime),
                                                    )]
        return SdkObserveResponse(**observation)

    @staticmethod
    def _reason(error: Exception) -> UnavailableReason:
        if isinstance(error, ServiceError) and error.code in (
            "runtime_unconfigured", "runtime_busy", "runtime_generation_changed", "session_required",
        ):
            return error.code
        return "runtime_unavailable"

    async def catalog(self) -> SdkCatalogResponse:
        try:
            raw, _, _ = await self._metadata("catalog", b"{}")
            return SdkCatalogResponse.model_validate(raw)
        except (OSError, ValueError, ServiceError) as error:
            return SdkCatalogResponse(authenticated=None, models=[], reason=self._reason(error))

    def _retired_receipt(self, attempt: str) -> AcknowledgeAttempt | None:
        try:
            raw = read_private_json(self.retired, attempt + ".json")
            if raw is None:
                return None
            receipt = AcknowledgeAttempt.model_validate(raw)
            if receipt.operation_ref != attempt:
                raise ValueError("Retired SDK receipt identity mismatch")
            return receipt
        except (OSError, ValueError):
            raise _fault("native_proof_mismatch") from None

    async def start(self, command: SdkChatStart, inspector: AttachmentInspector | None = None) -> SdkAttemptState:
        config = self._validate_material()
        attempt = command.attempt_id
        reference = command.reference()
        if (reference.resource_key, reference.session_generation) != self._identity():
            raise _fault("runtime_generation_changed")
        self._prepare_journals()
        if attempt in self.jobs or self.ledger.read(attempt) is not None or self._retired_receipt(attempt) is not None:
            raise _fault("attempt_already_dispatched")
        scopes = [self._media_scope(command, reference.resource_key, reference.session_generation, original.media_type)
                  for original in command.attachments]
        if command.attachment_probe is None and any(not self.attachments.supports(scope) for scope in scopes):
            raise _fault("attachment_adapter_unverified")
        reservation = self.profiles.reserve(ENGINE, purpose="execution")
        marker = self._args(reference, attempt)
        arming = False
        try:
            if command.attachments:
                inspected = [NativeAttachment.model_validate(item.model_dump()) for item in command.attachments]
                async with materialize(inspected, inspector):
                    pass
                if (reference.resource_key, reference.session_generation) != self._identity():
                    raise _fault("runtime_generation_changed")
            initial = command.model_dump_json(exclude={
                "attempt_id", "resource_key", "session_generation", "configuration_generation", "attachment_probe",
            }).encode() + b"\n"
            if len(initial) > MAX_SDK_START_BYTES:
                raise _fault("attachment_too_large", 413)
            digest = sha256(initial).hexdigest()
            self.owner.idle_root()
            arming = True
            self.profiles.arm_dispatch(ENGINE, marker)
            proof = self.ledger.arm(attempt, ENGINE, reference, digest)
            probe = (scopes[0], command.attachment_probe) if command.attachment_probe is not None else None
            job = _Job(reference, reservation, proof, command.tool_profile, frozenset(tool.name for tool in command.tools), probe)
            self.jobs[attempt] = job
            job.task = asyncio.create_task(self._run(job, config, initial, command.timeout_seconds))
        except BaseException:
            if arming:
                self.profiles.quarantine(ENGINE)
            reservation.release()
            raise
        return SdkAttemptState(attempt_id=attempt, state="running")

    async def _exchange(self, job: _Job, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> _HostTerminal:
        dispatches = 0
        ids: set[str] = set()
        product_catalog = job.tool_profile == "product_catalog_reads"
        business_id = None
        while True:
            raw = await _read_frame(reader)
            kind = raw.get("kind")
            if kind == "terminal":
                terminal = _HostTerminal.model_validate(raw)
                expected_product_calls = len(PRODUCT_CATALOG_TOOLS) if business_id is not None else 1
                if terminal.provider_dispatches > dispatches or (
                    terminal.outcome == "completed"
                    and (
                        dispatches != len(ids) + 1 or terminal.provider_dispatches != dispatches
                        or (product_catalog and len(ids) != expected_product_calls)
                    )
                ):
                    raise ValueError("SDK terminal does not match authorized callbacks")
                if await reader.read(1):
                    raise ValueError("Output after SDK terminal")
                return terminal
            if kind == "dispatch":
                event = SdkDispatchEvent.model_validate(raw)
                if event.ordinal != dispatches + 1 or dispatches != len(ids):
                    raise ValueError("Unexpected SDK dispatch ordinal")
                dispatches = event.ordinal
            elif kind == "tool_call":
                event = SdkToolEvent.model_validate(raw)
                if (
                    len(ids) >= MAX_DISPATCHES - 1 or dispatches != len(ids) + 1
                    or event.name not in job.tool_names or event.call_id in ids
                ):
                    raise ValueError("Unexpected SDK callback")
                if product_catalog:
                    if event.name != PRODUCT_CATALOG_TOOLS[len(ids)]:
                        raise ValueError("Unexpected product catalog callback order")
                    if event.name == PRODUCT_CATALOG_TOOLS[1]:
                        query = event.arguments.get("q")
                        if business_id is None or not isinstance(query, dict) or query.get("business_id_eq") != business_id:
                            raise ValueError("Product callback must use the resolved business")
                ids.add(event.call_id)
            else:
                raise ValueError("Unknown SDK channel event")
            if event.seq != len(job.events) + 1:
                raise ValueError("SDK channel event sequence invalid")
            job.events.append(event)
            future = asyncio.get_running_loop().create_future()
            job.pending = future
            try:
                reply = await future
                if product_catalog and isinstance(event, SdkToolEvent) and event.name == PRODUCT_CATALOG_TOOLS[0]:
                    business_id = _resolved_business(strict_json(reply)["result"])
                writer.write(reply + b"\n")
                await writer.drain()
            finally:
                job.pending = None

    async def _run(self, job: _Job, config: _Config, initial: bytes, timeout: int) -> None:
        job.started.set()
        terminal = None
        try:
            terminal = await self.owner.run(
                job.reference, "execute", config.command("execute"), initial, timeout,
                lambda reader, writer: self._exchange(job, reader, writer),
            )
        except (OSError, ValueError, RecursionError, TimeoutError, ServiceError):
            pass
        finally:
            job.state = "unknown"
            try:
                if terminal is not None and terminal.failure_code is not None:
                    logger.info("sdk_chat_terminal outcome=abandoned_unknown reason={}", terminal.failure_code)
                closed = self.owner.closed_record(job.reference, "execute")
                if closed is not None:
                    success = terminal is not None and terminal.outcome == "completed" and terminal.known_child_closed
                    proof = self.ledger.close(job.proof, "completed" if success else "abandoned_unknown")
                    if success:
                        if job.attachment_probe is not None:
                            scope, probe = job.attachment_probe
                            if probe_answer_hash(terminal.text, probe.answer_normalization) == probe.expected_answer_sha256:
                                try:
                                    self.attachments.write_candidate(scope, AcknowledgeAttempt(
                                        **job.reference.model_dump(), terminal_proof_id=proof.terminal_proof_id,
                                    ))
                                except (OSError, ValueError, ServiceError):
                                    logger.info("sdk_chat_attachment_qualification_unavailable")
                        job.events.append(SdkAnswerEvent(
                            seq=len(job.events) + 1, text=terminal.text, proof=self.ledger.project(proof),
                        ))
                        job.state = "completed"
            finally:
                if job.state != "completed":
                    job.events.clear()
                self.profiles.quarantine(ENGINE)
                job.reservation.release()

    def _reference(self, attempt: str, reference: ReconcileAttempt) -> ReconcileAttempt:
        if _canonical_uuid(attempt) != reference.operation_ref or reference.resource_key != self.profiles.identity(ENGINE):
            raise _fault("native_proof_mismatch")
        return ReconcileAttempt.model_validate(reference.model_dump(include={
            "resource_key", "session_generation", "operation_ref",
        }))

    def _owned(self, attempt: str, request: ReconcileAttempt) -> _Job:
        reference = self._reference(attempt, request)
        job = self.jobs.get(attempt)
        if job is None:
            raise _fault("sdk_attempt_missing", 404)
        if job.reference != reference:
            raise _fault("native_proof_mismatch")
        return job

    def poll(self, attempt: str, request: SdkAttemptPoll) -> SdkEventsResponse:
        job = self._owned(attempt, request)
        if job.state != "unknown" and request.after > len(job.events):
            raise _fault("invalid_cursor", 422)
        return SdkEventsResponse(attempt_id=attempt, state=job.state, events=job.events[request.after:])

    def reply(self, attempt: str, request: SdkAttemptReply) -> SdkReplyResponse:
        job = self._owned(attempt, request)
        payload = {"seq": request.seq, "permit": True} if request.permit is True else {
            "seq": request.seq, "result": request.result,
        }
        raw = _encode(payload, limit=66560)
        digest = sha256(raw).hexdigest()
        previous = job.replies.get(request.seq)
        if previous is not None:
            if previous != digest:
                raise _fault("sdk_reply_conflict")
            return SdkReplyResponse()
        if (
            job.state != "running" or job.pending is None or job.pending.done()
            or not job.events or job.events[-1].seq != request.seq
            or (request.permit is True) != (job.events[-1].kind == "dispatch")
        ):
            raise _fault("sdk_event_not_pending")
        if request.permit is True and self._identity() != (job.reference.resource_key, job.reference.session_generation):
            raise _fault("runtime_generation_changed")
        job.replies[request.seq] = digest
        job.pending.set_result(raw)
        return SdkReplyResponse()

    async def cancel(self, attempt: str, request: ReconcileAttempt) -> SdkAttemptState:
        job = self._owned(attempt, request)
        if job.task is not None and not job.task.done():
            await job.started.wait()
            if not job.task.cancelling():
                job.task.cancel()
            await asyncio.shield(asyncio.gather(job.task, return_exceptions=True))
        return SdkAttemptState(attempt_id=attempt, state=job.state)

    def _lookup(self, attempt: str, reference: ReconcileAttempt) -> NativeAttemptProof | None:
        proof = self.ledger.read(attempt)
        if proof is not None and not self.ledger.matches(proof, ENGINE, reference):
            raise _fault("native_proof_mismatch")
        return proof

    def reconcile(self, attempt: str, request: ReconcileAttempt) -> NativeTerminalReply:
        reference = self._reference(attempt, request)
        proof = self._lookup(attempt, reference)
        if proof is None or self.owner.closed_record(reference, "execute") is None:
            raise _fault("native_proof_missing")
        if proof.state == "dispatch_armed":
            self.profiles.validate_reconcile_dispatch(ENGINE, self._args(reference, attempt))
            proof = self.ledger.close(proof, "abandoned_unknown")
        return self.ledger.project(proof)

    def acknowledge(self, attempt: str, request: AcknowledgeAttempt) -> SdkAckResponse:
        reference = self._reference(attempt, request)
        prior = self._retired_receipt(attempt)
        if prior is not None and prior != request:
            raise _fault("native_proof_mismatch")
        proof = self._lookup(attempt, reference)
        if proof is None:
            if prior is None:
                raise _fault("native_proof_missing")
            return SdkAckResponse()
        if not proof.process_closed or proof.terminal_proof_id != request.terminal_proof_id:
            raise _fault("native_proof_mismatch")
        closed = self.owner.closed_record(reference, "execute")
        if closed is None and prior is None:
            raise _fault("native_proof_missing")
        if prior is None:
            write_private_record(self.retired / (attempt + ".json"), request.model_dump_json().encode(), exclusive=True)
        if closed is not None:
            self.owner.forget(closed)
        self.profiles.reconcile_dispatch_if_owned(ENGINE, self._args(reference, attempt))
        self.ledger.acknowledge(attempt, ENGINE, request)
        self.jobs.pop(attempt, None)
        return SdkAckResponse()

    async def close(self) -> None:
        self.closing = True
        try:
            await asyncio.gather(*(self.cancel(attempt, job.reference) for attempt, job in tuple(self.jobs.items())))
        finally:
            await self.owner.close()


def register_sdk_chat_routes(app: FastAPI) -> None:
    attempt_path = PREFIX + "/attempts/{attempt_id}"

    @app.post(PREFIX + "/observe", response_model=SdkObserveResponse, response_model_exclude_unset=True)
    async def observe(request: SdkChatObserve) -> SdkObserveResponse:
        return await app.state.sdk_chat.observe(request)

    @app.post(PREFIX + "/catalog", response_model=SdkCatalogResponse)
    async def catalog(_request: Closed) -> SdkCatalogResponse:
        return await app.state.sdk_chat.catalog()

    @app.post(PREFIX + "/start", response_model=SdkAttemptState)
    async def start(request: SdkChatStart) -> SdkAttemptState:
        inspector = app.state.attachment_inspector if request.attachments else None
        return await app.state.sdk_chat.start(request, inspector)

    @app.post(attempt_path + "/events", response_model=SdkEventsResponse)
    async def events(attempt_id: Annotated[str, ApiPath(min_length=36, max_length=36)],
                     request: SdkAttemptPoll) -> SdkEventsResponse:
        return app.state.sdk_chat.poll(attempt_id, request)

    @app.post(attempt_path + "/reply", response_model=SdkReplyResponse)
    async def reply(attempt_id: Annotated[str, ApiPath(min_length=36, max_length=36)],
                    request: SdkAttemptReply) -> SdkReplyResponse:
        return app.state.sdk_chat.reply(attempt_id, request)

    @app.post(attempt_path + "/cancel", response_model=SdkAttemptState)
    async def cancel(attempt_id: Annotated[str, ApiPath(min_length=36, max_length=36)],
                     request: ReconcileAttempt) -> SdkAttemptState:
        return await app.state.sdk_chat.cancel(attempt_id, request)

    @app.post(attempt_path + "/reconcile", response_model=NativeTerminalReply)
    async def reconcile(attempt_id: Annotated[str, ApiPath(min_length=36, max_length=36)],
                        request: ReconcileAttempt) -> NativeTerminalReply:
        return app.state.sdk_chat.reconcile(attempt_id, request)

    @app.post(attempt_path + "/acknowledge", response_model=SdkAckResponse)
    async def acknowledge(attempt_id: Annotated[str, ApiPath(min_length=36, max_length=36)],
                          request: AcknowledgeAttempt) -> SdkAckResponse:
        return app.state.sdk_chat.acknowledge(attempt_id, request)
