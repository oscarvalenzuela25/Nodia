"""Private contracts for bounded Gemini Agentic SDK chat."""

import json
from typing import Annotated, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from sdk_chat_catalog import SdkChatTool
from teacher_sdk_policy import PROMPT_LIMIT

PRODUCT_CATALOG_TOOLS = ("nodia_businesses_list", "nodia_products_list")
PRODUCT_UPDATE_TOOL = "nodia_products_prepare_update"
PRODUCT_UPDATE_TOOLS = frozenset((*PRODUCT_CATALOG_TOOLS, "nodia_products_get", PRODUCT_UPDATE_TOOL))
SdkChatToolProfile = Literal["product_catalog_reads", "business_reads", "product_update_proposal"]
SdkChatToolName = Annotated[str, Field(pattern=r"^nodia_[a-z0-9_]+$", max_length=64)]
MAX_TURN_BYTES = 262144
MAX_TOOL_BYTES = 65536
MAX_CATALOG_BYTES = 131072
MAX_CATALOG_TOOLS = 12
MAX_DISPATCHES = 3


def wire_bytes(value: object) -> bytes:
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")


class _Closed(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True)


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
    def closed_local_schema(cls, value: dict[str, object]) -> dict[str, object]:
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
                    if (depth or not parsed or parsed.scheme != "https" or parsed.netloc != "nodia.local"
                            or parsed.query or parsed.fragment or not parsed.path.startswith("/schemas/")):
                        raise ValueError("sdk_catalog_invalid")
                pending.extend((item, depth + 1) for item in node.values())
            elif isinstance(node, list):
                pending.extend((item, depth + 1) for item in node)
        return value

    def descriptor(self) -> SdkChatTool:
        return {"name": self.name, "description": self.description, "inputSchema": self.input_schema}


class SdkChatExecuteRequest(SdkChatSelection):
    canonical_prompt: str = Field(min_length=1, max_length=PROMPT_LIMIT)
    timeout_seconds: int = Field(ge=1, le=300)
    tool_profile: SdkChatToolProfile = "product_catalog_reads"
    tools: list[SdkChatToolDescriptor] = Field(max_length=MAX_CATALOG_TOOLS)

    @field_validator("canonical_prompt")
    @classmethod
    def bounded_prompt(cls, value: str) -> str:
        if not value.strip() or len(value.encode("utf-8")) > PROMPT_LIMIT:
            raise ValueError("context_limit")
        return value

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
        return self
