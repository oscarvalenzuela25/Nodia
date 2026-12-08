import io
import json
import unittest
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from sdk_chat_contract import SdkChatExecuteRequest, wire_bytes
from sdk_chat_guard import SdkChatGuard, same_json, source_call, strict_wire_json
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


class SdkChatExchangeTests(unittest.TestCase):
    def _guard(self, authorize, session):
        command = TeacherSDKHostRequest(
            contract="teacher-sdk-host/1",
            operation_id="28bd8810-44dc-4c12-a477-75b0f657bf18",
            request_hash="a" * 64,
            host_nonce="c" * 32,
            model_id="gemini-synthetic-chat-test",
            effort_id="medium",
            prompt="Consulta sintética",
            deadline_at=(datetime.now(timezone.utc) + timedelta(seconds=30)).isoformat(),
        )
        return SdkChatGuard(command, [], base="https://provider.invalid", project="fake-project", token="fake-token",
                            user_agent="test-fixture", authorize=authorize, session=session,
                            validators={"nodia_businesses_list": _AllowedSchema()})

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
        with self.assertRaisesRegex(ValueError, "literal_error"):
            SdkChatExecuteRequest.model_validate({**sample, "tools": [descriptor, {**descriptor, "name": "finish"}]})
