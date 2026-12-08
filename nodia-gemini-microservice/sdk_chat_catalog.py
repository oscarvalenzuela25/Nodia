"""Verify the pinned SDK's local declarations and restore the owned wire catalog."""

from copy import deepcopy
import json
from typing import Sequence, TypedDict


class SdkChatTool(TypedDict):
    name: str
    description: str
    inputSchema: dict[str, object]


class SdkChatCatalogError(ValueError):
    pass


# localharness in 0.1.23 adds these presentation fields to Python functions.
# They are absent from the approved Nodia schemas and the engine strips them
# before the Python hooks can see a tool call.
_SDK_PRESENTATION_FIELDS = {
    "toolAction": {
        "description": "Brief 2-5 word phrase in -ing form describing the specific action. "
        "Capitalize like a sentence. Some examples: 'Analyzing directory', 'Searching the web', "
        "'Checking git status', 'Running tests', 'Searching code'.",
        "type": "string",
    },
    "toolSummary": {
        "description": "Brief 2-5 word noun phrase describing the specific task. "
        "Capitalize like a sentence. Some examples: 'Directory analysis', 'Web search', "
        "'Git status check', 'Test execution', 'Code search'.",
        "type": "string",
    },
}


def _canonical(value: object) -> str:
    try:
        return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False)
    except (TypeError, ValueError, RecursionError):
        raise SdkChatCatalogError("sdk_catalog_invalid") from None


def _pinned_python_schema(schema: dict[str, object]) -> dict[str, object]:
    projected = deepcopy(schema)
    properties, required = projected.get("properties"), projected.get("required", [])
    if (not isinstance(properties, dict) or not isinstance(required, list)
            or properties.keys() & _SDK_PRESENTATION_FIELDS.keys()
            or any(not isinstance(name, str) or name not in properties for name in required)):
        raise SdkChatCatalogError("sdk_catalog_invalid")
    # The business descriptors contain local definitions and the SDK omits
    # empty required arrays there. Preserve every other constraint exactly.
    definitions = projected.get("$defs", {})
    if not isinstance(definitions, dict):
        raise SdkChatCatalogError("sdk_catalog_invalid")
    for definition in definitions.values():
        if isinstance(definition, dict) and definition.get("required") == []:
            del definition["required"]
    properties.update(deepcopy(_SDK_PRESENTATION_FIELDS))
    projected["required"] = [*required, "toolSummary", "toolAction"]
    return projected


def compose_sdk_chat_tools(request: dict[str, object], tools: Sequence[SdkChatTool]) -> dict[str, object]:
    """Apply the verified projection before any provider exchange.

    The host supplies the frozen Server descriptors and its own finish control.
    This check covers function declarations only. The transport owner must also
    validate the request and bind each response before delivering it to the SDK.
    """
    if request.get("toolConfig") != {"functionCallingConfig": {"mode": "NONE"}}:
        raise SdkChatCatalogError("sdk_tool_config_mismatch")

    declared = request.get("tools")
    if (not isinstance(declared, list) or len(declared) != 1
            or not isinstance(declared[0], dict) or set(declared[0]) != {"functionDeclarations"}):
        raise SdkChatCatalogError("sdk_catalog_mismatch")
    wire = declared[0]["functionDeclarations"]
    if not isinstance(wire, list) or len(wire) != len(tools):
        raise SdkChatCatalogError("sdk_catalog_mismatch")

    owned: dict[str, dict[str, object]] = {}
    pinned: dict[str, str] = {}
    for tool in tools:
        name, schema = tool["name"], tool["inputSchema"]
        if (name in owned or schema.get("type") != "object"
                or schema.get("additionalProperties") is not False):
            raise SdkChatCatalogError("sdk_catalog_invalid")
        declaration = {"name": name, "description": tool["description"], "parametersJsonSchema": schema}
        owned[name] = deepcopy(declaration)
        pinned[name] = _canonical(declaration if name == "finish" else {
            **declaration, "parametersJsonSchema": _pinned_python_schema(schema),
        })
    if "finish" not in owned:
        raise SdkChatCatalogError("sdk_catalog_invalid")

    seen: set[str] = set()
    for item in wire:
        name = item.get("name") if isinstance(item, dict) else None
        if not isinstance(name, str) or name in seen or pinned.get(name) != _canonical(item):
            raise SdkChatCatalogError("sdk_catalog_mismatch")
        seen.add(name)
    return {
        **request,
        "tools": [{"functionDeclarations": list(owned.values())}],
        "toolConfig": {"functionCallingConfig": {"mode": "AUTO"}},
    }
