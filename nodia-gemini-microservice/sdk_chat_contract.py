"""Private contracts for bounded Gemini Agentic SDK chat."""

import base64
from hashlib import sha256
import json
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, ValidationInfo, field_validator, model_validator

from sdk_chat_catalog import SdkChatTool
from teacher_sdk_policy import TeacherSDKHostRequest

PRODUCT_CATALOG_TOOLS = ("nodia_businesses_list", "nodia_products_list")
PRODUCT_UPDATE_TOOL = "nodia_products_prepare_update"
PRODUCT_UPDATE_TOOLS = frozenset((*PRODUCT_CATALOG_TOOLS, "nodia_products_get", PRODUCT_UPDATE_TOOL))
SdkChatToolProfile = Literal["product_catalog_reads", "business_reads", "product_update_proposal"]
SdkChatToolName = Annotated[str, Field(pattern=r"^nodia_[a-z0-9_]+$", max_length=64)]
MAX_TURN_BYTES = 262144
MAX_PROMPT_BYTES = 180 * 1024
MAX_TOOL_BYTES = 65536
MAX_CATALOG_BYTES = 131072
MAX_CATALOG_TOOLS = 16
MAX_DISPATCHES = 3
MAX_ATTACHMENTS = 4
MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024
MAX_ATTACHMENTS_BYTES = 24 * 1024 * 1024
MAX_ATTACHMENT_BASE64 = 4 * ((MAX_ATTACHMENT_BYTES + 2) // 3)
MAX_SDK_START_BYTES = 33 * 1024 * 1024

SdkAttachmentMediaType = Literal[
    "image/png", "image/jpeg", "image/webp", "application/pdf",
    "audio/wav", "audio/ogg", "audio/webm", "audio/mpeg", "audio/mp4",
]

_CLOSED_SCHEMA_IDS = {
    "nodia_products_export_csv": "nodia-ai-artifacts/1",
    "nodia_providers_export_csv": "nodia-ai-artifacts/1",
    "nodia_invoices_file": "nodia-ai-artifacts/1",
    "nodia_invoices_ocr": "urn:nodia:ai:invoice-ocr:v1",
}


def wire_bytes(value: object) -> bytes:
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")


class _Closed(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True, hide_input_in_errors=True)


def _prompt_bytes(value: str) -> str:
    if not value.strip() or len(value.encode("utf-8")) > MAX_PROMPT_BYTES:
        raise ValueError("context_limit")
    return value


class SdkChatHostCommand(TeacherSDKHostRequest):
    prompt: str = Field(min_length=1, max_length=MAX_PROMPT_BYTES)

    @field_validator("prompt")
    @classmethod
    def prompt_bytes(cls, value: str) -> str:
        return _prompt_bytes(value)


class SdkChatAttachment(_Closed):
    kind: Literal["image", "pdf", "audio"]
    media_type: SdkAttachmentMediaType
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    content_base64: str = Field(min_length=4, max_length=MAX_ATTACHMENT_BASE64, repr=False)

    @model_validator(mode="after")
    def original_shape(self) -> "SdkChatAttachment":
        kind = "pdf" if self.media_type == "application/pdf" else self.media_type.partition("/")[0]
        if (self.kind != kind or not self.content_base64.isascii() or len(self.content_base64) % 4
                or not 0 < self.decoded_size() <= MAX_ATTACHMENT_BYTES):
            raise ValueError("attachment_invalid")
        return self

    def decoded_size(self) -> int:
        padding = 2 if self.content_base64.endswith("==") else int(self.content_base64.endswith("="))
        return len(self.content_base64) // 4 * 3 - padding

    def original_bytes(self) -> bytes:
        try:
            original = base64.b64decode(self.content_base64, validate=True)
        except ValueError:
            raise ValueError("attachment_invalid") from None
        if (len(original) != self.decoded_size() or sha256(original).hexdigest() != self.sha256
                or base64.b64encode(original).decode("ascii") != self.content_base64):
            raise ValueError("attachment_invalid")
        return original


class SdkChatSelection(_Closed):
    model_id: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,1023}$")
    effort_id: str | None = Field(max_length=256)

    @field_validator("effort_id")
    @classmethod
    def exact_effort(cls, value: str | None) -> str | None:
        if value is not None and (not value or value != value.strip()
                or len(value.encode("utf-8")) > 256 or not value.isprintable()):
            raise ValueError("selection_invalid")
        return value


class SdkChatToolDescriptor(_Closed):
    name: SdkChatToolName
    description: str = Field(min_length=1, max_length=2048)
    input_schema: dict[str, object]

    @field_validator("description")
    @classmethod
    def bounded_description(cls, value: str) -> str:
        if not value.strip() or len(value.encode("utf-8")) > 2048:
            raise ValueError("sdk_catalog_invalid")
        return value

    @field_validator("input_schema")
    @classmethod
    def closed_local_schema(cls, value: dict[str, object], info: ValidationInfo) -> dict[str, object]:
        if (value.get("type") != "object" or value.get("additionalProperties") is not False
                or len(wire_bytes(value)) > MAX_TOOL_BYTES):
            raise ValueError("sdk_catalog_invalid")
        pending: list[tuple[object, int]] = [(value, 0)]
        while pending:
            node, depth = pending.pop()
            if depth > 16:
                raise ValueError("sdk_catalog_invalid")
            if isinstance(node, dict):
                if "$dynamicRef" in node or "$recursiveRef" in node:
                    raise ValueError("sdk_catalog_invalid")
                if "$ref" in node and not (
                        isinstance(node["$ref"], str) and node["$ref"].startswith("#/$defs/")):
                    raise ValueError("sdk_catalog_invalid")
                if "$id" in node:
                    parsed = urlsplit(node["$id"]) if isinstance(node["$id"], str) else None
                    owns_other_root = parsed is not None and node["$id"] == _CLOSED_SCHEMA_IDS.get(info.data.get("name"))
                    nodia_https_root = (parsed is not None and parsed.scheme == "https" and parsed.netloc == "nodia.local"
                                        and not parsed.query and not parsed.fragment and parsed.path.startswith("/schemas/"))
                    if depth or not (owns_other_root or nodia_https_root):
                        raise ValueError("sdk_catalog_invalid")
                pending.extend((item, depth + 1) for item in node.values())
            elif isinstance(node, list):
                pending.extend((item, depth + 1) for item in node)
        return value

    def descriptor(self) -> SdkChatTool:
        return {"name": self.name, "description": self.description, "inputSchema": self.input_schema}


class SdkChatExecuteRequest(SdkChatSelection):
    canonical_prompt: str = Field(min_length=1, max_length=MAX_PROMPT_BYTES)
    timeout_seconds: int = Field(ge=1, le=300)
    tool_profile: SdkChatToolProfile = "product_catalog_reads"
    tools: list[SdkChatToolDescriptor] = Field(max_length=MAX_CATALOG_TOOLS)
    attachments: list[SdkChatAttachment] = Field(default_factory=list, max_length=MAX_ATTACHMENTS, repr=False)

    @field_validator("canonical_prompt")
    @classmethod
    def bounded_prompt(cls, value: str) -> str:
        return _prompt_bytes(value)

    @model_validator(mode="after")
    def validate_catalog(self) -> "SdkChatExecuteRequest":
        names = {tool.name for tool in self.tools}
        if (
            len(names) != len(self.tools)
            or (self.tool_profile == "product_catalog_reads" and names != set(PRODUCT_CATALOG_TOOLS))
            or (self.tool_profile == "business_reads" and PRODUCT_UPDATE_TOOL in names)
            or (self.tool_profile == "product_update_proposal"
                and (PRODUCT_UPDATE_TOOL not in names or not names <= PRODUCT_UPDATE_TOOLS))
            or len(wire_bytes([tool.model_dump() for tool in self.tools])) > MAX_CATALOG_BYTES
        ):
            raise ValueError("sdk_catalog_invalid")
        if sum(attachment.decoded_size() for attachment in self.attachments) > MAX_ATTACHMENTS_BYTES:
            raise ValueError("attachment_too_large")
        return self
