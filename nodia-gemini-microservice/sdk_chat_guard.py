"""Owned loopback validation and serial CCPA dispatch for the SDK chat pilot."""

from dataclasses import dataclass
from decimal import Decimal
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import math
import re
import secrets
import threading
from typing import Callable, Protocol
from urllib.parse import urlsplit

from sdk_chat_catalog import SdkChatCatalogError, SdkChatTool, compose_sdk_chat_tools
from sdk_chat_contract import (
    MAX_DISPATCHES, MAX_TOOL_BYTES, MAX_TURN_BYTES, PRODUCT_UPDATE_TOOL, SdkChatAttachment, wire_bytes,
)
from teacher_sdk_guard import validate_request
from teacher_sdk_policy import (
    SCHEMA,
    SDKPolicyError,
    TeacherSDKAnswer,
    TeacherSDKHostRequest,
    canonical_hash,
    finish_tool_configuration,
    reject_constant,
    unique_pairs,
)

FINISH = "finish"
FINISH_DESCRIPTOR: SdkChatTool = {
    "name": FINISH,
    "description": (
        "Finish your task and end the interaction. Don't call this tool unless you are confident that "
        "your solution is correct, for example after you've written tests, executed them, and verified "
        "the task is complete."
    ),
    "inputSchema": SCHEMA,
}
TOOL_TICKET = "_nodia_sdk_callback_ticket"
_MAX_SAFE_INTEGER = 9007199254740991
_TIMESTAMP = r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z"
_FENCE = chr(96) * 3
_PROMPT_HEADER = "<USER_REQUEST>\n"
_PROMPT_SURROGATE = "Verified SDK chat prompt"
_AUDIO_METADATA = "\n\nThe user has uploaded {} audio file(s). Consider them as a part of their message.\n</ADDITIONAL_METADATA>"


def _safe_integer(token: str) -> int:
    if len(token) > 17:
        raise SDKPolicyError("number_unrepresentable")
    value = int(token)
    if abs(value) > _MAX_SAFE_INTEGER:
        raise SDKPolicyError("number_unrepresentable")
    return value


def _safe_float(token: str) -> float:
    if len(token) > 96:
        raise SDKPolicyError("number_unrepresentable")
    value = float(token)
    if not math.isfinite(value) or Decimal(str(value)) != Decimal(token):
        raise SDKPolicyError("number_unrepresentable")
    if value.is_integer() and abs(value) > _MAX_SAFE_INTEGER:
        raise SDKPolicyError("number_unrepresentable")
    return value


def strict_wire_json(raw: bytes) -> object:
    """Preserve the JSON values that the Node gateway can receive exactly."""
    try:
        return json.loads(raw.decode("utf-8"), object_pairs_hook=unique_pairs,
                          parse_constant=reject_constant, parse_int=_safe_integer, parse_float=_safe_float)
    except (UnicodeError, ValueError, RecursionError, ArithmeticError) as error:
        if isinstance(error, SDKPolicyError):
            raise
        raise SDKPolicyError("wire_json_invalid") from None


def sdk_failure_code(error: BaseException, default: str = "sdk_execution_failed") -> str:
    # Only code strings emitted by the policy modules may cross the pipe.
    if isinstance(error, (SDKPolicyError, SdkChatCatalogError)) and len(error.args) == 1:
        code = error.args[0]
        if isinstance(code, str) and re.fullmatch(r"[a-z][a-z0-9_]{0,63}", code):
            return code
    if isinstance(error, (EOFError, BrokenPipeError)):
        return "channel_closed"
    if isinstance(error, TimeoutError):
        return "transport_timeout"
    if type(error).__module__ == "requests.exceptions":
        return ("transport_timeout" if type(error).__name__ in ("ConnectTimeout", "ReadTimeout")
                else "provider_transport_failed")
    return default


def same_json(left: object, right: object) -> bool:
    """Match numbers across SDK runtime encoding while keeping booleans and strings distinct."""
    if type(left) in (int, float) and type(right) in (int, float):
        return left == right
    if type(left) is not type(right):
        return False
    if isinstance(left, dict):
        return left.keys() == right.keys() and all(same_json(value, right[key]) for key, value in left.items())
    if isinstance(left, list):
        return len(left) == len(right) and all(same_json(a, b) for a, b in zip(left, right))
    return left == right


def _identifier(value: object) -> bool:
    return (isinstance(value, str) and value.isprintable() and value.strip() == value
            and 0 < len(value.encode("utf-8")) <= 512)


def _tool_object(value: object) -> dict[str, object]:
    if not isinstance(value, dict) or len(wire_bytes(value)) > MAX_TOOL_BYTES:
        raise SDKPolicyError("tool_payload_invalid")
    pending: list[tuple[object, int]] = [(value, 0)]
    while pending:
        item, depth = pending.pop()
        if depth > 16:
            raise SDKPolicyError("tool_payload_invalid")
        if isinstance(item, dict):
            if TOOL_TICKET in item:
                raise SDKPolicyError("tool_payload_invalid")
            pending.extend((child, depth + 1) for child in item.values())
        elif isinstance(item, list):
            pending.extend((child, depth + 1) for child in item)
    return value


def _sdk_callback_result(name: str, result: dict[str, object]) -> dict[str, object]:
    # In 0.1.23 a top-level error field marks an SDK failure even when null.
    if name == PRODUCT_UPDATE_TOOL:
        if "error" not in result or result["error"] is not None:
            raise SDKPolicyError("sdk_preparation_result_invalid")
        return {"result": result}
    return result


@dataclass
class _Call:
    name: str
    arguments: dict[str, object]
    provider_id: str | None
    signature: str | None
    sdk_id: str | None = None
    ticket: str | None = None
    result: dict[str, object] | None = None
    delivered: bool = False
    detached_signatures: frozenset[str] = frozenset()


def _typed_metadata(part: dict[str, object], allowed: set[str]) -> None:
    if (set(part) - allowed
            or ("text" in part and not isinstance(part["text"], str))
            or ("thought" in part and type(part["thought"]) is not bool)
            or ("thoughtSignature" in part and not isinstance(part["thoughtSignature"], str))):
        raise SDKPolicyError("provider_parts_invalid")


def _read_call(part: dict[str, object]) -> _Call:
    _typed_metadata(part, {"functionCall", "thoughtSignature"})
    value = part["functionCall"]
    if not isinstance(value, dict) or set(value) - {"name", "args", "id"}:
        raise SDKPolicyError("provider_call_invalid")
    name = value.get("name")
    provider_id = value.get("id")
    if (not isinstance(name, str) or ("id" in value and provider_id != "" and not _identifier(provider_id))):
        raise SDKPolicyError("provider_call_invalid")
    return _Call(name, _tool_object(value.get("args")), provider_id or None, part.get("thoughtSignature") or None)


def _read_packets(raw: bytes, streaming: bool) -> list[dict[str, object]]:
    if not raw or len(raw) > MAX_TURN_BYTES:
        raise SDKPolicyError("provider_reply_limit")
    if streaming:
        events = []
        for event in raw.replace(b"\r\n", b"\n").split(b"\n\n"):
            if not event.strip():
                continue
            lines = event.splitlines()
            data = [line[5:].strip() for line in lines if line.startswith(b"data:")]
            if not data or any(line and not line.startswith((b"data:", b":")) for line in lines):
                raise SDKPolicyError("provider_reply_framing")
            events.append(b"\n".join(data))
    else:
        events = [raw]
    if not 0 < len(events) <= 128:
        raise SDKPolicyError("provider_reply_limit")
    packets = []
    for event in events:
        value = strict_wire_json(event)
        packet = value.get("response", value) if isinstance(value, dict) else None
        if not isinstance(packet, dict):
            raise SDKPolicyError("provider_reply_invalid")
        packets.append(packet)
    return packets


def source_call(raw: bytes, streaming: bool) -> tuple[bytes, _Call]:
    """Capture the raw call before localharness rewrites provider arguments."""
    packets = _read_packets(raw, streaming)
    called = None
    detached_signatures: set[str] = set()
    stopped = False
    for packet in packets:
        candidates = packet.get("candidates", [])
        if not isinstance(candidates, list) or len(candidates) > 1:
            raise SDKPolicyError("provider_candidates_invalid")
        for candidate in candidates:
            if stopped or not isinstance(candidate, dict):
                raise SDKPolicyError("provider_candidates_invalid")
            content = candidate.get("content", {})
            if (not isinstance(content, dict) or content.get("role", "model") != "model"
                    or set(content) - {"parts", "role"}):
                raise SDKPolicyError("provider_parts_invalid")
            parts = content.get("parts", [])
            if not isinstance(parts, list) or len(parts) > 64:
                raise SDKPolicyError("provider_parts_invalid")
            for part in parts:
                if not isinstance(part, dict):
                    raise SDKPolicyError("provider_parts_invalid")
                if "functionCall" in part:
                    if called is not None:
                        raise SDKPolicyError("provider_call_parallel")
                    called = _read_call(part)
                else:
                    _typed_metadata(part, {"text", "thought", "thoughtSignature"})
                    if not set(part) & {"text", "thoughtSignature"}:
                        raise SDKPolicyError("provider_parts_invalid")
                    signature = part.get("thoughtSignature")
                    if isinstance(signature, str) and signature:
                        detached_signatures.add(signature)
            reason = candidate.get("finishReason")
            if reason is not None:
                if reason != "STOP":
                    raise SDKPolicyError("provider_stop_invalid")
                stopped = True
    if not stopped or called is None:
        raise SDKPolicyError("provider_call_missing")
    if called.signature is None:
        called.detached_signatures = frozenset(detached_signatures)
    if called.name == FINISH:
        try:
            TeacherSDKAnswer.model_validate(called.arguments)
        except ValueError:
            raise SDKPolicyError("source_finish_invalid") from None
    body = (b"".join(b"data: " + wire_bytes(packet) + b"\n\n" for packet in packets)
            if streaming else wire_bytes(packets[0]))
    return body, called


def _validate_history_signature(call: _Call, signature: str | None) -> None:
    if signature == call.signature:
        return
    if call.signature is not None:
        raise SDKPolicyError("sdk_history_signature_missing" if signature is None else "sdk_history_signature_changed")
    # localharness can move a detached thought signature onto the tool call.
    # Accept only an unambiguous value from that call's single source response.
    if len(call.detached_signatures) > 1:
        raise SDKPolicyError("sdk_history_signature_ambiguous")
    if signature not in call.detached_signatures:
        raise SDKPolicyError("sdk_history_signature_unexpected")


def _validate_history(contents: list[object], calls: list[_Call]) -> None:
    """Verify the owned continuation and restore preparation results for the provider."""
    history: list[dict[str, object]] = []
    for message in contents[1:]:
        if (not isinstance(message, dict) or set(message) != {"role", "parts"}
                or message["role"] not in ("model", "user") or not isinstance(message["parts"], list)):
            raise SDKPolicyError("sdk_history_message_shape")
        for part in message["parts"]:
            if not isinstance(part, dict):
                raise SDKPolicyError("sdk_history_part_shape")
            if "functionCall" in part or "functionResponse" in part:
                history.append(part)
            else:
                try:
                    _typed_metadata(part, {"text", "thought", "thoughtSignature"})
                except SDKPolicyError:
                    raise SDKPolicyError("sdk_history_part_metadata") from None
    if len(history) != 2 * len(calls):
        raise SDKPolicyError("sdk_history_tool_count")
    for index, call in enumerate(calls):
        if call.name == FINISH or not call.delivered or call.result is None or call.sdk_id is None:
            raise SDKPolicyError("sdk_history_receipt_pending")
        first, second = history[index * 2:index * 2 + 2]
        if "functionCall" not in first or set(second) != {"functionResponse"}:
            raise SDKPolicyError("sdk_history_tool_order")
        serialized = first["functionCall"]
        if not call.arguments and isinstance(serialized, dict) and "args" not in serialized:
            # localharness omits empty args in history. The originating call and
            # its validated callback must already have supplied the empty object.
            first["functionCall"] = {**serialized, "args": {}}
        try:
            request = _read_call(first)
        except SDKPolicyError:
            raise SDKPolicyError("sdk_history_call_shape") from None
        if request.name != call.name:
            raise SDKPolicyError("sdk_history_call_name")
        if request.provider_id != call.sdk_id:
            raise SDKPolicyError("sdk_history_call_id")
        _validate_history_signature(call, request.signature)
        if not same_json(request.arguments, call.arguments):
            raise SDKPolicyError("sdk_history_arguments_changed")
        response = second["functionResponse"]
        if not isinstance(response, dict) or set(response) != {"id", "name", "response"}:
            raise SDKPolicyError("sdk_history_result_shape")
        if response["id"] != call.sdk_id:
            raise SDKPolicyError("sdk_history_result_id")
        if response["name"] != call.name:
            raise SDKPolicyError("sdk_history_result_name")
        payload = response["response"]
        if not isinstance(payload, dict) or set(payload) != {"output"} or not isinstance(payload["output"], str):
            raise SDKPolicyError("sdk_history_result_payload")
        prefix = (rf"Created At: {_TIMESTAMP}\nCompleted At: {_TIMESTAMP}\n"
                  rf"Tool response for {re.escape(call.name)}:\n")
        header = re.match(prefix, payload["output"])
        if not header:
            raise SDKPolicyError("sdk_history_result_header")
        match = re.fullmatch(_FENCE + r"json\n(.+)\n" + _FENCE, payload["output"][header.end():], flags=re.DOTALL)
        if not match:
            raise SDKPolicyError("sdk_history_result_framing")
        try:
            result = strict_wire_json(match[1].encode("utf-8"))
        except (SDKPolicyError, UnicodeError):
            raise SDKPolicyError("sdk_history_result_json") from None
        if not same_json(result, _sdk_callback_result(call.name, call.result)):
            raise SDKPolicyError("sdk_history_result_changed")
        if call.name == PRODUCT_UPDATE_TOOL:
            original = wire_bytes(call.result).decode("utf-8")
            payload["output"] = f'{payload["output"][:header.end()]}{_FENCE}json\n{original}\n{_FENCE}'


class _Validator(Protocol):
    def is_valid(self, value: object) -> bool: ...


def tool_validators(tools: list[SdkChatTool]) -> dict[str, _Validator]:
    from jsonschema import Draft202012Validator
    from referencing import Registry

    validators = {}
    for tool in [*tools, FINISH_DESCRIPTOR]:
        Draft202012Validator.check_schema(tool["inputSchema"])
        validators[tool["name"]] = Draft202012Validator(tool["inputSchema"], registry=Registry())
    return validators


class SdkChatGuard:
    """Keep each local request, provider call and gateway result in a single owned turn."""

    def __init__(self, command: TeacherSDKHostRequest, tools: list[SdkChatTool], *,
                 base: str, project: str, token: str, user_agent: str,
                 authorize: Callable[[int], None], validators: dict[str, _Validator], session=None,
                 attachments: tuple[SdkChatAttachment, ...] = ()):
        endpoint = urlsplit(base)
        if (endpoint.scheme != "https" or not endpoint.hostname or endpoint.username or endpoint.password
                or endpoint.port not in (None, 443) or endpoint.query or endpoint.fragment
                or endpoint.path not in ("", "/") or not isinstance(project, str)
                or not project.isprintable() or project != project.strip() or not 0 < len(project.encode("utf-8")) <= 1024
                or not isinstance(token, str) or not token or not token.isascii()
                or len(token) > 16384 or any(ord(char) < 33 or ord(char) > 126 for char in token)):
            raise SDKPolicyError("provider_identity_invalid")
        self.command = command
        self.tools = [*tools, FINISH_DESCRIPTOR]
        self.validators = validators
        self.base = base.rstrip("/")
        self.project = project
        self.headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json", "User-Agent": user_agent}
        self.authorize = authorize
        self.incoming_token = secrets.token_hex(32)
        self.binding = command.binding()["binding_hash"]
        self.provider_dispatches = 0
        self.failure_code: str | None = None
        self._calls: list[_Call] = []
        self._sdk_ids: set[str] = set()
        self._initial_context: str | None = None
        self._original_parts = [
            {"inlineData": {"mimeType": item.media_type, "data": item.content_base64}} for item in attachments
        ]
        self._audio_count = sum(item.kind == "audio" for item in attachments)
        self._request_limit = MAX_TURN_BYTES + sum(
            len(item.content_base64) + len(wire_bytes({"inlineData": {"mimeType": item.media_type, "data": ""}})) + 1
            for item in attachments
        )
        self._lock = threading.Lock()
        self._server: HTTPServer | None = None
        self._thread: threading.Thread | None = None
        if session is None:
            import requests
            from requests.adapters import HTTPAdapter

            session = requests.Session()
            session.trust_env = False
            session.mount("https://", HTTPAdapter(max_retries=0))
        self.session = session

    @property
    def failed(self) -> bool:
        return self.failure_code is not None

    def _verify_initial(self, item: object) -> dict[str, object]:
        if not isinstance(item, dict) or not isinstance(item.get("parts"), list) or not item["parts"]:
            raise SDKPolicyError("prompt_mismatch")
        first, *originals = item["parts"]
        if originals != self._original_parts:
            raise SDKPolicyError("sdk_attachment_mismatch")
        if not isinstance(first, dict) or set(first) != {"text"} or not isinstance(first["text"], str):
            raise SDKPolicyError("prompt_mismatch")
        prefix = _PROMPT_HEADER + self.command.prompt
        if not first["text"].startswith(prefix):
            raise SDKPolicyError("prompt_mismatch")
        suffix = first["text"][len(prefix):]
        if self._audio_count:
            audio = _AUDIO_METADATA.format(self._audio_count)
            if not suffix.endswith(audio):
                raise SDKPolicyError("prompt_mismatch")
            suffix = suffix[:-len(audio)] + "\n</ADDITIONAL_METADATA>"
        # The pinned Teacher validator checks the wrapper, time, route and effort.
        return {**item, "parts": [{"text": _PROMPT_HEADER + _PROMPT_SURROGATE + suffix}]}

    def _request(self, target: str, raw: bytes) -> dict[str, object]:
        value = strict_wire_json(raw)
        if not isinstance(value, dict):
            raise SDKPolicyError("sdk_request_invalid")
        composed = compose_sdk_chat_tools(value, self.tools)
        contents = composed.get("contents")
        if not isinstance(contents, list) or not contents:
            raise SDKPolicyError("sdk_request_invalid")
        # Reuse the pinned host's route, prompt wrapper, effort and top-level
        # field checks. The full history and dynamic catalog are verified here.
        declarations = composed["tools"][0]["functionDeclarations"]
        initial = self._verify_initial(contents[0])
        probe = {**composed, "contents": [initial],
                 "tools": [{"functionDeclarations": [declarations[-1]]}],
                 "toolConfig": finish_tool_configuration()}
        validate_request(self.command.model_copy(update={"prompt": _PROMPT_SURROGATE}), target, wire_bytes(probe))
        generation = composed.get("generationConfig", {})
        if (not isinstance(generation, dict) or set(generation) - {"maxOutputTokens", "thinkingConfig"}
                or not isinstance(generation.get("thinkingConfig", {}), dict)
                or set(generation.get("thinkingConfig", {})) - {"thinkingLevel", "includeThoughts"}
                or ("includeThoughts" in generation.get("thinkingConfig", {})
                    and type(generation["thinkingConfig"]["includeThoughts"]) is not bool)
                or ("maxOutputTokens" in generation and (type(generation["maxOutputTokens"]) is not int
                    or not 0 < generation["maxOutputTokens"] <= 65535))):
            raise SDKPolicyError("sdk_generation_invalid")
        instruction = composed.get("systemInstruction", {})
        if (not isinstance(instruction, dict) or set(instruction) - {"parts", "role"}
                or instruction.get("role", "user") not in ("user", "system", "model")
                or not isinstance(instruction.get("parts", []), list)
                or any(not isinstance(part, dict) or set(part) != {"text"} or not isinstance(part["text"], str)
                       for part in instruction.get("parts", []))):
            raise SDKPolicyError("sdk_system_context_invalid")
        stable_context = canonical_hash({**composed, "contents": [initial]})
        if self._initial_context is not None and stable_context != self._initial_context:
            raise SDKPolicyError("sdk_context_changed")
        _validate_history(contents, self._calls)
        self._initial_context = stable_context
        return composed

    def forward(self, target: str, raw: bytes) -> tuple[bytes, str]:
        with self._lock:
            if self.failed or self.provider_dispatches >= MAX_DISPATCHES or len(raw) > self._request_limit:
                raise SDKPolicyError("provider_dispatch_limit")
            value = self._request(target, raw)
            payload = wire_bytes({"project": self.project, "model": self.command.model_id, "request": value})
            if len(payload) > self._request_limit:
                raise SDKPolicyError("context_limit")
            ordinal = self.provider_dispatches + 1
        self.authorize(ordinal)
        with self._lock:
            if self.failed or ordinal != self.provider_dispatches + 1:
                raise SDKPolicyError("provider_dispatch_unbound")
            remaining = self.command.remaining()
            self.provider_dispatches = ordinal
        streaming = ":streamGenerateContent" in target
        route = "/v1internal:streamGenerateContent?alt=sse" if streaming else "/v1internal:generateContent"
        # A model can spend the first part of the admitted window reading or reasoning.
        # The owning supervisor enforces the same absolute deadline even on a stalled read.
        with self.session.post(self.base + route, data=payload, headers=self.headers, allow_redirects=False,
                               stream=True, timeout=(min(5, remaining), remaining)) as response:
            if response.status_code != 200:
                status = response.status_code
                if type(status) is int and 100 <= status <= 599:
                    raise SDKPolicyError(f"provider_http_{status}")
                raise SDKPolicyError("provider_status_invalid")
            reply = bytearray()
            for chunk in response.iter_content(chunk_size=16384):
                self.command.remaining()
                reply.extend(chunk)
                if len(reply) > MAX_TURN_BYTES:
                    raise SDKPolicyError("provider_reply_limit")
        body, call = source_call(bytes(reply), streaming)
        with self._lock:
            validator = self.validators.get(call.name)
            if self.failed or validator is None or call.provider_id in self._sdk_ids:
                raise SDKPolicyError("provider_call_rejected")
            if not validator.is_valid(call.arguments):
                raise SDKPolicyError("provider_arguments_invalid")
            self._calls.append(call)
        return body, "text/event-stream" if streaming else "application/json"

    def bind_hook(self, name: str, arguments: object, call_id: object, step_id: object, server: object) -> str | None:
        with self._lock:
            call = self._calls[-1] if self._calls else None
            if (self.failed or call is None or call.name != name or server is not None
                    or not _identifier(call_id) or not _identifier(step_id) or call.sdk_id is not None
                    or call_id in self._sdk_ids or (call.provider_id is not None and call_id != call.provider_id)
                    or not same_json(arguments, call.arguments)):
                self._fail_locked("sdk_hook_unbound")
                raise SDKPolicyError("sdk_hook_unbound")
            call.sdk_id = call_id
            self._sdk_ids.add(call_id)
            if name != FINISH:
                call.ticket = secrets.token_hex(16)
            return call.ticket

    def take_callback(self, name: str, ticket: object) -> tuple[str, dict[str, object]]:
        with self._lock:
            call = self._calls[-1] if self._calls else None
            if (self.failed or call is None or call.name != name or call.sdk_id is None
                    or call.ticket is None or not isinstance(ticket, str) or ticket != call.ticket):
                self._fail_locked("sdk_callback_unbound")
                raise SDKPolicyError("sdk_callback_unbound")
            call.ticket = None
            return call.sdk_id, call.arguments

    def accept_result(self, name: str, call_id: str, result: object) -> dict[str, object]:
        value = _tool_object(result)
        with self._lock:
            call = self._calls[-1]
            if self.failed or call.name != name or call.sdk_id != call_id or call.result is not None:
                self._fail_locked("sdk_result_unbound")
                raise SDKPolicyError("sdk_result_unbound")
            sdk_result = _sdk_callback_result(name, value)
            call.result = value
        return sdk_result

    def acknowledge_hook(self, name: str, call_id: object, error: object) -> None:
        with self._lock:
            call = self._calls[-1] if self._calls else None
            if (self.failed or call is None or call.name == FINISH or call.name != name
                    or call.sdk_id is None or call.sdk_id != call_id or call.result is None or call.delivered
                    or error is not None):
                self._fail_locked("sdk_result_unbound")
                raise SDKPolicyError("sdk_result_unbound")
            call.delivered = True

    def finish_hash(self) -> str:
        with self._lock:
            call = self._calls[-1] if self._calls else None
            if (self.failed or call is None or call.name != FINISH or call.sdk_id is None
                    or self.provider_dispatches != len(self._calls)
                    or any(not call.delivered for call in self._calls[:-1])):
                raise SDKPolicyError("finish_unverified")
            return canonical_hash(call.arguments)

    def _fail_locked(self, code: str) -> None:
        if self.failure_code is None:
            self.failure_code = code

    def fail(self, code: str = "sdk_execution_failed") -> None:
        with self._lock:
            self._fail_locked(code)

    def start(self) -> str:
        guard = self

        class Handler(BaseHTTPRequestHandler):
            def setup(self) -> None:
                super().setup()
                self.connection.settimeout(5)

            def log_message(self, _format, *args) -> None:
                pass

            def do_POST(self) -> None:
                token = self.headers.get("X-Nodia-Teacher-Token", "")
                binding = self.headers.get("X-Nodia-Teacher-Binding", "")
                if (not token.isascii() or not binding.isascii()
                        or not secrets.compare_digest(token, guard.incoming_token)
                        or not secrets.compare_digest(binding, guard.binding)):
                    self.reply(401)
                    return
                try:
                    lengths = self.headers.get_all("Content-Length", [])
                    if (len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,8}", lengths[0])
                            or self.headers.get("Transfer-Encoding") is not None):
                        raise SDKPolicyError("sdk_request_framing")
                    length = int(lengths[0])
                    if not 0 < length <= guard._request_limit:
                        raise SDKPolicyError("sdk_request_limit")
                    self.connection.settimeout(min(5, guard.command.remaining()))
                    raw = self.rfile.read(length)
                    if len(raw) != length:
                        raise SDKPolicyError("sdk_request_framing")
                    body, content_type = guard.forward(self.path, raw)
                except Exception as error:
                    guard.fail(sdk_failure_code(error, "provider_transport_failed"))
                    self.reply(409)
                    return
                try:
                    self.reply(200, body, content_type)
                except OSError:
                    guard.fail("sdk_transport_closed")

            def reply(self, status: int, body: bytes = b"", content_type: str = "text/plain") -> None:
                self.close_connection = True
                self.send_response(status)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                if body:
                    self.wfile.write(body)

        server = HTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.05}, daemon=True)
        try:
            thread.start()
        except BaseException:
            server.server_close()
            raise
        self._server, self._thread = server, thread
        return f"http://127.0.0.1:{server.server_port}"

    def close(self) -> None:
        if self._server is not None:
            self._server.shutdown()
            self._server.server_close()
        if self._thread is not None:
            self._thread.join()
        self.session.close()
