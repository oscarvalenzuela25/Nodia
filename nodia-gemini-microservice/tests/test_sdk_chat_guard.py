from base64 import b64encode
from hashlib import sha256
import io
import json
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from pydantic import ValidationError

from sdk_chat_contract import MAX_PROMPT_BYTES, PRODUCT_UPDATE_TOOL, SdkChatAttachment, SdkChatExecuteRequest, SdkChatHostCommand, wire_bytes
from sdk_chat_guard import FINISH_DESCRIPTOR, SdkChatGuard, _validate_history, same_json, source_call, strict_wire_json
from teacher_sdk_policy import SDKPolicyError, TeacherSDKHostRequest


def _packet(*calls):
    return b"data: " + wire_bytes({
        "response": {"candidates": [{
            "content": {"role": "model", "parts": [
                {"functionCall": call, "thoughtSignature": "ZXhhbXBsZQ=="} for call in calls
            ]},
            "finishReason": "STOP",
        }]}
    }) + b"\n\n"


def _businesses(arguments):
    return {"name": "nodia_businesses_list", "id": "call-committed", "args": arguments}


def _tool_output(name, result):
    fence = chr(96) * 3
    return (
        "Created At: 2026-12-07T22:30:00Z\nCompleted At: 2026-12-07T22:30:01Z\n"
        f"Tool response for {name}:\n{fence}json\n"
        + wire_bytes(result).decode("utf-8") + f"\n{fence}"
    )


class _FakeResponse(io.BytesIO):
    status_code = 200

    def iter_content(self, chunk_size):
        while chunk := self.read(chunk_size):
            yield chunk


class _AllowedSchema:
    def is_valid(self, _value):
        return True


class SdkChatSourceTests(unittest.TestCase):
    def test_return_original_arguments_and_signature_even_when_hook_normalizes_a_number(self):
        original = {"page": 1, "q": {"stock_gteq": 1.0, "name_cont": "Ferretería", "active": False}}
        body, call = source_call(_packet(_businesses(original)), streaming=True)
        self.assertIs(type(call.arguments["q"]["stock_gteq"]), float)
        self.assertEqual(call.provider_id, "call-committed")
        self.assertEqual(call.signature, "ZXhhbXBsZQ==")
        self.assertEqual(json.loads(body.strip()[5:])["candidates"][0]["content"]["parts"][0]["functionCall"]["args"], original)
        self.assertTrue(same_json(call.arguments, {**original, "q": {**original["q"], "stock_gteq": 1}}))
        self.assertFalse(same_json(call.arguments, {**original, "q": {**original["q"], "active": 0}}))

    def test_reject_values_that_lose_precision_in_the_callback_protocol(self):
        for value in (b"9007199254740993", b"1.00000000000000001", b"1e999"):
            with self.subTest(value=value), self.assertRaisesRegex(SDKPolicyError, "number_unrepresentable"):
                strict_wire_json(value)
        with self.assertRaisesRegex(SDKPolicyError, "invalid_json"):
            strict_wire_json(b'{"value":0,"value":1}')

    def test_reject_multiple_executable_parts_before_exposing_either_call(self):
        with self.assertRaisesRegex(SDKPolicyError, "provider_call_parallel"):
            source_call(_packet(_businesses({"page": 1}), _businesses({"page": 2})), streaming=True)
        with self.assertRaisesRegex(SDKPolicyError, "tool_payload_invalid"):
            source_call(_packet(_businesses({"_nodia_sdk_callback_ticket": "injected"})), streaming=True)


class SdkChatHistoryTests(unittest.TestCase):
    def setUp(self):
        arguments = {"page": 1, "q": {"stock_gteq": 1.0}}
        _, self.call = source_call(_packet(_businesses(arguments)), streaming=True)
        self.call.sdk_id = self.call.provider_id
        self.call.result = {"data": [{"name": "Negocio sintético", "stock": 0}]}
        self.call.delivered = True
        self.request = {
            "functionCall": _businesses({"page": 1, "q": {"stock_gteq": 1}}),
            "thoughtSignature": self.call.signature,
        }
        self.response = {"functionResponse": {
            "id": self.call.sdk_id,
            "name": self.call.name,
            "response": {"output": self.output(self.call.result)},
        }}
        self.history = [
            {"role": "user", "parts": [{"text": "Consulta sintética"}]},
            {"role": "model", "parts": [self.request]},
            {"role": "model", "parts": [self.response]},
        ]

    def output(self, result):
        return _tool_output(self.call.name, result)

    def test_owned_result_and_equivalent_number_continue(self):
        _validate_history(self.history, [self.call])

    def test_distinguish_absent_changed_and_unexpected_signatures_safely(self):
        del self.request["thoughtSignature"]
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_signature_missing$"):
            _validate_history(self.history, [self.call])
        self.request["thoughtSignature"] = "firma-sintética-distinta"
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_signature_changed$"):
            _validate_history(self.history, [self.call])
        self.call.signature = None
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_signature_unexpected$"):
            _validate_history(self.history, [self.call])

    def received_call(self, *detached, signature=None, call_id=None):
        tool_call = _businesses(self.call.arguments)
        if call_id is not None:
            tool_call["id"] = call_id
        part = {"functionCall": tool_call}
        if signature is not None:
            part["thoughtSignature"] = signature
        raw_parts = [part, *({"thoughtSignature": item} for item in detached)]
        packet = {"response": {"candidates": [{
            "content": {"role": "model", "parts": raw_parts},
            "finishReason": "STOP",
        }]}}
        _, received = source_call(b"data: " + wire_bytes(packet) + b"\n\n", streaming=True)
        received.sdk_id = received.provider_id
        received.result = self.call.result
        received.delivered = True
        return received

    def test_accept_relocated_signature_with_one_value_from_its_own_source(self):
        signature = self.call.signature
        received = self.received_call(signature, signature)
        _validate_history(self.history, [received])

    def test_accept_omission_of_an_empty_source_signature(self):
        received = self.received_call(signature="")
        del self.request["thoughtSignature"]
        _validate_history(self.history, [received])

    def test_reject_relocated_signature_when_its_source_has_distinct_values(self):
        received = self.received_call(self.call.signature, "c3ludGhldGljLW90aGVyLXNpZw==")
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_signature_ambiguous$"):
            _validate_history(self.history, [received])
        self.request["thoughtSignature"] = "c3ludGhldGljLWFtYmlndW91cy1zaWc="
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_signature_ambiguous$"):
            _validate_history(self.history, [received])

    def test_reject_relocated_signature_with_no_matching_source_value(self):
        received = self.received_call("c3ludGhldGljLW90aGVyLXNpZw==")
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_signature_unexpected$"):
            _validate_history(self.history, [received])

    def test_reject_detached_signature_replacing_the_original_attached_one(self):
        received = self.received_call(self.call.signature, signature="c3ludGhldGljLW90aGVyLXNpZw==")
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_signature_changed$"):
            _validate_history(self.history, [received])

    def test_reject_signature_moved_between_responses(self):
        first = self.received_call(self.call.signature)
        second = self.received_call(call_id="call-next")
        self.history.extend([
            {"role": "model", "parts": [{
                **self.request,
                "functionCall": {**self.request["functionCall"], "id": second.sdk_id},
            }]},
            {"role": "model", "parts": [{
                "functionResponse": {**self.response["functionResponse"], "id": second.sdk_id}
            }]},
        ])
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_signature_unexpected$"):
            _validate_history(self.history, [first, second])

    def test_detect_pending_or_detached_tool_receipt(self):
        self.call.delivered = False
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_receipt_pending$"):
            _validate_history(self.history, [self.call])
        self.call.delivered = True
        self.response["functionResponse"]["id"] = "call-other"
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_result_id$"):
            _validate_history(self.history, [self.call])

    def test_detect_changed_arguments_before_reading_the_tool_result(self):
        self.request["functionCall"]["args"]["q"]["stock_gteq"] = "1"
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_arguments_changed$"):
            _validate_history(self.history, [self.call])

    def test_restores_omitted_sdk_history_args_only_for_an_original_empty_object(self):
        function = self.request["functionCall"]
        del function["args"]
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_call_shape$"):
            _validate_history(self.history, [self.call])
        self.call.arguments = {}
        _validate_history(self.history, [self.call])
        self.assertEqual(self.request["functionCall"]["args"], {})
        self.request["functionCall"]["args"] = None
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_history_call_shape$"):
            _validate_history(self.history, [self.call])

    def test_distinguish_result_header_framing_json_and_owned_value(self):
        output = self.response["functionResponse"]["response"]
        formatted = output["output"]
        variants = (
            (formatted.replace("Created At", "Generated At"), "header"),
            (formatted + "\nframing-extra", "framing"),
            (formatted.replace('"stock":0', '"stock":NaN'), "json"),
            (self.output({"data": [{"name": "Negocio sintético", "stock": False}]}), "changed"),
        )
        for text, reason in variants:
            with self.subTest(reason=reason):
                output["output"] = text
                with self.assertRaisesRegex(SDKPolicyError, f"^sdk_history_result_{reason}$"):
                    _validate_history(self.history, [self.call])


class SdkChatExchangeTests(unittest.TestCase):
    def _guard(self, authorize, session, *, prompt="Consulta sintética", attachments=()):
        command = SdkChatHostCommand(
            contract="teacher-sdk-host/1",
            operation_id="28bd8810-44dc-4c12-a477-75b0f657bf18",
            request_hash="a" * 64,
            host_nonce="c" * 32,
            model_id="gemini-synthetic-chat-test",
            effort_id="medium",
            prompt=prompt,
            deadline_at=(datetime.now(timezone.utc) + timedelta(seconds=30)).isoformat(),
        )
        return SdkChatGuard(command, [], base="https://provider.invalid", project="fake-project", token="fake-token",
                            user_agent="test-fixture", authorize=authorize, session=session,
                            validators={name: _AllowedSchema() for name in ("nodia_businesses_list", PRODUCT_UPDATE_TOOL, "finish")},
                            attachments=attachments)

    def test_permit_before_post_and_consume_exact_callback_ticket_once(self):
        events = []

        def post(_url, **options):
            self.assertFalse(options["allow_redirects"])
            events.append("post")
            return _FakeResponse(_packet(_businesses({"page": 1, "q": {"subtotal": 1.0}})))

        class Session:
            def post(self, *args, **kwargs):
                return post(*args, **kwargs)

        guard = self._guard(lambda ordinal: events.append(ordinal), Session())
        with patch.object(guard, "_request", return_value={"contents": []}):
            guard.forward("/v1beta/models/gemini-synthetic-chat-test:streamGenerateContent?alt=sse", b"{}")
        self.assertEqual(events, [1, "post"])
        ticket = guard.bind_hook("nodia_businesses_list", {"page": 1, "q": {"subtotal": 1}},
                                 "call-committed", "step-1", None)
        call_id, arguments = guard.take_callback("nodia_businesses_list", ticket)
        self.assertEqual(call_id, "call-committed")
        self.assertIs(type(arguments["q"]["subtotal"]), float)
        with self.assertRaisesRegex(SDKPolicyError, "sdk_callback_unbound"):
            guard.take_callback("nodia_businesses_list", ticket)
        self.assertTrue(guard.failed)

    def test_forwards_owned_preparation_as_success_with_full_public_result(self):
        source = {"name": PRODUCT_UPDATE_TOOL, "id": "call-preparation", "args": {"partial": {"id": "42"}}}

        class Session:
            def post(self, *_args, **_kwargs):
                return _FakeResponse(_packet(source))

        guard = self._guard(lambda _: None, Session())
        with patch.object(guard, "_request", return_value={"contents": []}):
            guard.forward("/v1beta/models/gemini-synthetic-chat-test:streamGenerateContent?alt=sse", b"{}")
        ticket = guard.bind_hook(source["name"], source["args"], source["id"], "step-1", None)
        call_id, _ = guard.take_callback(source["name"], ticket)
        result = {"status": "needs_clarification", "draft_id": "synthetic-draft", "draft_revision": 1,
                  "proposal": None, "missing_fields": ["price"], "clarification_keys": ["price"], "error": None}
        with self.assertRaisesRegex(SDKPolicyError, "^sdk_preparation_result_invalid$"):
            guard.accept_result(source["name"], call_id, {**result, "error": "failed"})
        projected = guard.accept_result(source["name"], call_id, result)
        guard.acknowledge_hook(source["name"], call_id, None)
        self.assertEqual(projected, {"result": result})

        output = {"output": _tool_output(source["name"], projected)}
        history = [
            {"role": "user", "parts": [{"text": "Preparación sintética"}]},
            {"role": "model", "parts": [{"functionCall": source, "thoughtSignature": "ZXhhbXBsZQ=="}]},
            {"role": "model", "parts": [{"functionResponse": {"id": call_id, "name": source["name"], "response": output}}]},
        ]
        for unowned in (result, {**projected, "extra": True}, {"result": {**result, "draft_revision": 2}}):
            with self.subTest(unowned=unowned), self.assertRaisesRegex(SDKPolicyError, "^sdk_history_result_changed$"):
                output["output"] = _tool_output(source["name"], unowned)
                _validate_history(history, guard._calls)
        output["output"] = _tool_output(source["name"], projected)
        _validate_history(history, guard._calls)
        self.assertEqual(output["output"], _tool_output(source["name"], result))

    def test_refused_permit_spends_no_provider_exchange(self):
        def deny(_ordinal):
            raise SDKPolicyError("provider_dispatch_denied")

        class NoPost:
            def post(self, *_args, **_kwargs):
                raise AssertionError("HTTP cannot start before authorization")

        guard = self._guard(deny, NoPost())
        with patch.object(guard, "_request", return_value={"contents": []}):
            with self.assertRaisesRegex(SDKPolicyError, "provider_dispatch_denied"):
                guard.forward("/v1beta/models/gemini-synthetic-chat-test:streamGenerateContent?alt=sse", b"{}")
        self.assertEqual(guard.provider_dispatches, 0)

    def test_response_read_can_use_the_admitted_attempt_deadline(self):
        limits = []

        class Session:
            def post(self, *_args, **options):
                limits.append(options["timeout"])
                return _FakeResponse(_packet({"name": "finish", "args": {"text": "Resultado"}}))

        route = "/v1beta/models/gemini-synthetic-chat-test:streamGenerateContent?alt=sse"
        for remaining in (4, 85):
            with self.subTest(remaining=remaining):
                guard = self._guard(lambda _: None, Session())
                with (patch.object(type(guard.command), "remaining", return_value=remaining),
                      patch.object(guard, "_request", return_value={"contents": []})):
                    guard.forward(route, b"{}")
                self.assertEqual(guard.provider_dispatches, 1)
        self.assertEqual(limits, [(4, 4), (5, 85)])

    def test_keeps_the_verified_original_and_audio_count_before_the_permit(self):
        original = b"synthetic audio"
        attachment = SdkChatAttachment(kind="audio", media_type="audio/wav", sha256=sha256(original).hexdigest(),
                                       content_base64=b64encode(original).decode("ascii"))
        text = ("<USER_REQUEST>\nConsulta sintética\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\n"
                "The current local time is: 2026-12-08T03:15:00Z.\n\n"
                "The user has uploaded 1 audio file(s). Consider them as a part of their message.\n</ADDITIONAL_METADATA>")
        inline = {"inlineData": {"mimeType": attachment.media_type, "data": attachment.content_base64}}
        calls = []

        class Session:
            def post(self, *_args, **options):
                self_request = json.loads(options["data"])["request"]
                calls.append(self_request["contents"][0]["parts"])
                return _FakeResponse(_packet({"name": "finish", "args": {"text": "Resultado"}}))

        guard = self._guard(lambda ordinal: calls.append(ordinal), Session(), attachments=(attachment,))
        route = "/v1beta/models/gemini-synthetic-chat-test:streamGenerateContent?alt=sse"
        wire = {"tools": [{"functionDeclarations": [{"name": FINISH_DESCRIPTOR["name"],
                        "description": FINISH_DESCRIPTOR["description"], "parametersJsonSchema": FINISH_DESCRIPTOR["inputSchema"]}]}],
                "toolConfig": {"functionCallingConfig": {"mode": "NONE"}},
                "generationConfig": {"thinkingConfig": {"thinkingLevel": "medium"}}}
        for parts, error in (
            ([{"text": text}], "sdk_attachment_mismatch"),
            ([{"text": text}, {"inlineData": {**inline["inlineData"], "mimeType": "audio/webm"}}], "sdk_attachment_mismatch"),
            ([{"text": text}, {"inlineData": {**inline["inlineData"], "data": "UQ=="}}], "sdk_attachment_mismatch"),
            ([{"text": text.replace("uploaded 1", "uploaded 2")}, inline], "prompt_mismatch"),
        ):
            wire["contents"] = [{"role": "user", "parts": parts}]
            with self.assertRaisesRegex(SDKPolicyError, f"^{error}$"):
                guard.forward(route, wire_bytes(wire))
        self.assertEqual(calls, [])
        parts = [{"text": text}, inline]
        wire["contents"] = [{"role": "user", "parts": parts}]
        guard.forward(route, wire_bytes(wire))
        self.assertEqual(calls, [1, parts])

    def test_chat_prompt_extends_the_pinned_teacher_limit_only_for_sdk_chat(self):
        prompt = "Á" * (MAX_PROMPT_BYTES // 2)
        offline_session = object()
        guard = self._guard(lambda _: None, offline_session, prompt=prompt)
        self.assertEqual(guard.command.prompt, prompt)
        with self.assertRaises(ValidationError):
            TeacherSDKHostRequest.model_validate(guard.command.model_dump())
        with self.assertRaises(ValidationError):
            self._guard(lambda _: None, offline_session, prompt=prompt + "X")

    def test_provider_status_distinguishes_spent_exchange_from_local_denial(self):
        class QuotaResponse(_FakeResponse):
            status_code = 429

        class Session:
            def post(self, *_args, **_kwargs):
                return QuotaResponse(b"private response must not appear in diagnostics")

        guard = self._guard(lambda _: None, Session())
        with patch.object(guard, "_request", return_value={"contents": []}):
            with self.assertRaisesRegex(SDKPolicyError, "^provider_http_429$"):
                guard.forward("/v1beta/models/gemini-synthetic-chat-test:streamGenerateContent?alt=sse", b"{}")
        self.assertEqual(guard.provider_dispatches, 1)

    def test_reject_unpublished_or_duplicate_tool_snapshots(self):
        descriptor = {"name": "nodia_products_list", "description": "Listar productos",
                      "input_schema": {"type": "object", "properties": {}, "additionalProperties": False}}
        sample = {"model_id": "gemini-synthetic-chat-test", "effort_id": "medium", "timeout_seconds": 7,
                  "canonical_prompt": "Ensayo de productos", "tools": [descriptor, descriptor]}
        with self.assertRaisesRegex(ValueError, "sdk_catalog_invalid"):
            SdkChatExecuteRequest.model_validate(sample)
        with self.assertRaises(ValidationError) as rejected:
            SdkChatExecuteRequest.model_validate({**sample, "tools": [descriptor, {**descriptor, "name": "finish"}]})
        self.assertEqual(rejected.exception.errors()[0]["loc"], ("tools", 1, "name"))
