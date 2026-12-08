"""Exact, private SDK media qualifications bound to a retired native terminal."""

from collections.abc import Callable
from hashlib import sha256
from itertools import islice
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, model_validator

from native_attempts import AcknowledgeAttempt
from native_sdk_chat_owner import write_private_record
from private_state_json import read_private_json
from sdk_chat_contract import SdkAttachmentMediaType, SdkChatSelection, wire_bytes
from service_errors import ServiceError
from teacher_text_contract import Closed, Hex64

ResourceKey = Annotated[str, Field(pattern=r"^gemini-profile:[0-9a-f]{64}$")]
SessionGeneration = Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]
_MAX_QUALIFICATIONS = 1000


class SdkAttachmentProbe(Closed):
    expected_answer_sha256: Hex64
    answer_normalization: Literal["literal", "speech_words_v1"] = "literal"


class SdkAttachmentScope(SdkChatSelection):
    contract: Literal["nodia-ai-gemini-sdk-attachments/1"] = "nodia-ai-gemini-sdk-attachments/1"
    resource_key: ResourceKey
    session_generation: SessionGeneration
    configuration_generation: Hex64
    media_type: SdkAttachmentMediaType

    def filename(self) -> str:
        stable = self.model_dump(exclude={"session_generation", "configuration_generation"})
        return sha256(wire_bytes(stable)).hexdigest() + ".json"


class _Qualification(Closed):
    scope: SdkAttachmentScope
    acknowledgement: AcknowledgeAttempt

    @model_validator(mode="after")
    def exact_origin(self) -> "_Qualification":
        if (self.scope.resource_key != self.acknowledgement.resource_key
                or self.scope.session_generation != self.acknowledgement.session_generation):
            raise ValueError("SDK attachment qualification identity mismatch")
        return self


class SdkAttachmentQualifications:
    def __init__(self, directory: Path, acknowledged: Callable[[AcknowledgeAttempt], bool]):
        self.directory = directory
        self.acknowledged = acknowledged

    def supports(self, scope: SdkAttachmentScope) -> bool:
        try:
            value = read_private_json(self.directory, scope.filename())
            if value is None:
                return False
            record = _Qualification.model_validate(value)
            return record.scope == scope and self.acknowledged(record.acknowledgement)
        except (OSError, ValueError, ServiceError):
            return False

    def write_candidate(self, scope: SdkAttachmentScope, acknowledgement: AcknowledgeAttempt) -> None:
        if self.supports(scope):
            return
        target = self.directory / scope.filename()
        if not target.exists() and len(list(islice(self.directory.glob("*.json"), _MAX_QUALIFICATIONS))) == _MAX_QUALIFICATIONS:
            raise ValueError("SDK attachment qualification capacity")
        record = _Qualification(scope=scope, acknowledgement=acknowledgement)
        write_private_record(target, record.model_dump_json().encode())
