"""SDK worker channel with a synthetic child and a real private journal."""

import test_support

import asyncio
from base64 import b64encode
from contextlib import nullcontext
from hashlib import sha256
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from uuid import uuid4

from pydantic import ValidationError

from attachment_inspector import AttachmentInspection
from native_attempts import AcknowledgeAttempt
from native_sdk_chat_sessions import (
    PREFIX, NativeSdkChatSessions, SdkAttemptPoll, SdkAttemptReply, SdkChatObserve, SdkChatStart,
)
from sdk_chat_contract import PRODUCT_CATALOG_TOOLS, SdkChatAttachment, SdkChatExecuteRequest, SdkChatToolDescriptor
from service_errors import ServiceError
from test_support import AppTestCase, HEADERS


def _descriptors(names: tuple[str, ...]) -> list[dict]:
    return [{"name": name, "description": "A synthetic read", "input_schema": {
        "type": "object", "additionalProperties": False,
    }} for name in names]


class _PipeWriter:
    def __init__(self):
        self.frames = asyncio.Queue()

    def write(self, raw: bytes):
        self.frames.put_nowait(json.loads(raw))

    async def drain(self):
        pass


class _Inspection:
    def __init__(self, root: Path):
        self.directory = root
        self.slots = asyncio.Semaphore(1)

    def reserve_native_bytes(self, _size):
        return nullcontext()

    async def decode(self, path, kind):
        if kind != "image" or path.read_bytes() != b"synthetic original":
            raise AssertionError("Inspector did not receive the bound original")
        return AttachmentInspection(media_type="image/png", page_count=None, duration_seconds=None, extracted_text=None)


class _OwnedChild:
    def __init__(self, *, kernel_closes=True):
        self.kernel_closes = kernel_closes
        self.record = None
        self.provider_permits = []
        self.business = str(uuid4())
        self.ambiguous = False
        self.tool_names = PRODUCT_CATALOG_TOOLS
        self.duplicate_id = False

    def idle_root(self):
        pass

    def _frames(self):
        seq = 1
        names = self.tool_names[:1] if self.ambiguous else self.tool_names
        for index, name in enumerate(names, 1):
            yield {"seq": seq, "kind": "dispatch", "ordinal": index}
            seq += 1
            yield {
                "seq": seq, "kind": "tool_call", "call_id": "opaque-" + str(1 if self.duplicate_id else index),
                "name": name, "arguments": {"limit": index} if name != PRODUCT_CATALOG_TOOLS[1] else {
                    "limit": index, "q": {"business_id_eq": self.business},
                },
            }
            seq += 1
        yield {"seq": seq, "kind": "dispatch", "ordinal": len(names) + 1}

    async def run(self, reference, action, command, initial, timeout, exchange):
        self.record = reference
        reader, writer = asyncio.StreamReader(), _PipeWriter()

        async def model():
            for event in self._frames():
                reader.feed_data(json.dumps(event).encode() + b"\n")
                reply = await writer.frames.get()
                if reply.get("permit") is True:
                    self.provider_permits.append(event["ordinal"])
            terminal = {
                "kind": "terminal", "outcome": "completed", "text": "Observed prices",
                "provider_dispatches": len(self.provider_permits), "known_child_closed": True,
            }
            reader.feed_data(json.dumps(terminal).encode() + b"\n")
            reader.feed_eof()

        task = asyncio.create_task(model())
        try:
            return await exchange(reader, writer)
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)

    def closed_record(self, reference, action):
        return self.record if self.kernel_closes and reference == self.record else None

    def forget(self, record):
        self.record = None

    async def close(self):
        pass


class SdkChatSessionTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.profile = self.root / "dedicated-sdk-profile"
        self.profile.mkdir(mode=0o700)
        epoch = self.profile / "session_epoch"
        epoch.write_text("1" * 32, encoding="ascii")
        epoch.chmod(0o600)
        if os.name == "nt":
            # The service checks POSIX profile ownership before any real launch.
            supplied_epoch = patch("native_sdk_chat_sessions._epoch", return_value="1" * 32)
            supplied_epoch.start()
            self.addCleanup(supplied_epoch.stop)
        self.child = _OwnedChild()
        self.sessions = self._sessions()
        self.addAsyncCleanup(self.sessions.close)
        self.request = self._command()
        self.reference = self.request.reference()
        self.attempt = self.request.attempt_id

    def _sessions(self) -> NativeSdkChatSessions:
        env = {
            "NODIA_GEMINI_CHAT_SDK_PROFILE": str(self.profile),
            "NODIA_TEACHER_SDK_ROOT": str(self.root / "sdk"),
            "NODIA_TEACHER_SDK_MANIFEST_SHA256": "b" * 64,
        }
        return NativeSdkChatSessions(
            self.root / "runtime", None, env, workdir=self.root / "tmp", owner=self.child,
        )

    def _command(self) -> SdkChatStart:
        resource, generation = self.sessions._identity()
        return SdkChatStart(
            attempt_id=str(uuid4()), resource_key=resource, session_generation=generation,
            model_id="discovered-test-model", effort_id="medium", canonical_prompt="List products", timeout_seconds=8,
            tools=_descriptors(PRODUCT_CATALOG_TOOLS),
        )

    def _select_business_reads(self, names: tuple[str, ...]):
        self.request = SdkChatStart.model_validate({
            **self.request.model_dump(), "tool_profile": "business_reads", "tools": _descriptors(names),
        })

    async def _event(self, *, after=0):
        for _ in range(25):
            poll = self.sessions.poll(self.attempt, SdkAttemptPoll(**self.reference.model_dump(), after=after))
            if poll.events:
                self.assertEqual(len(poll.events), 1)
                return poll.events[0]
            await asyncio.sleep(0)
        self.fail("No SDK event arrived")

    async def _start(self, inspector=None):
        with patch.object(self.sessions, "_validate_material", return_value=self.sessions.config):
            return await self.sessions.start(self.request, inspector)

    def _reply(self, seq: int, **response):
        return self.sessions.reply(
            self.attempt, SdkAttemptReply(**self.reference.model_dump(), seq=seq, **response),
        )

    def _business_result(self):
        return {"data": [{"id": self.child.business}], "meta": {"total_items": 2 if self.child.ambiguous else 1}}

    async def test_permits_gate_each_exchange_and_ack_retires_exact_attempt(self):
        self.assertEqual((await self._start()).state, "running")
        first = await self._event()
        self.assertEqual(first.kind, "dispatch")
        self.assertEqual(self.child.provider_permits, [])
        with self.assertRaises(ServiceError):
            self._reply(first.seq, result={"rows": []})
        self.assertTrue(self._reply(first.seq, permit=True).accepted)
        self.assertTrue(self._reply(first.seq, permit=True).accepted)
        for seq in range(2, 6):
            event = await self._event(after=seq - 1)
            self.assertEqual(event.seq, seq)
            if event.kind == "tool_call":
                self._reply(seq, result=self._business_result() if event.name == PRODUCT_CATALOG_TOOLS[0] else {"rows": [seq]})
            else:
                self._reply(seq, permit=True)
        answer = await self._event(after=5)
        self.assertEqual(answer.text, "Observed prices")
        self.assertEqual(self.child.provider_permits, [1, 2, 3])
        self.assertEqual(answer.proof, self.sessions.reconcile(self.attempt, self.reference))
        incorrect = AcknowledgeAttempt(**self.reference.model_dump(), terminal_proof_id=str(uuid4()))
        with self.assertRaises(ServiceError):
            self.sessions.acknowledge(self.attempt, incorrect)
        ack = AcknowledgeAttempt(**self.reference.model_dump(), terminal_proof_id=answer.proof.terminal_proof_id)
        self.assertTrue(self.sessions.acknowledge(self.attempt, ack).acknowledged)
        restarted = self._sessions()
        self.assertTrue(restarted.acknowledge(self.attempt, ack).acknowledged)
        self.assertIsNone(restarted.profiles.read_dispatch_marker("agentic"))
        with patch.object(restarted, "_validate_material", return_value=restarted.config):
            with self.assertRaisesRegex(ServiceError, "verificar"):
                await restarted.start(self.request)
        with self.assertRaises(ServiceError):
            restarted.acknowledge(self.attempt, incorrect)

    async def test_cancelled_attempt_remains_quarantined_through_restart_until_kernel_evidence(self):
        self.child.kernel_closes = False
        await self._start()
        event = await self._event()
        self.assertEqual(event.kind, "dispatch")
        state = await self.sessions.cancel(self.attempt, self.reference)
        self.assertEqual(state.state, "unknown")
        restarted = self._sessions()
        with self.assertRaises(ServiceError) as missing:
            restarted.reconcile(self.attempt, self.reference)
        self.assertEqual(missing.exception.code, "native_proof_missing")
        self.assertIsNotNone(restarted.profiles.read_dispatch_marker("agentic"))
        self.assertEqual(self.child.provider_permits, [])
        self.child.kernel_closes = True
        proof = restarted.reconcile(self.attempt, self.reference)
        self.assertEqual(proof.outcome, "abandoned_unknown")
        self.assertTrue(proof.process_closed)
        ack = AcknowledgeAttempt(**self.reference.model_dump(), terminal_proof_id=proof.terminal_proof_id)
        restarted.acknowledge(self.attempt, ack)
        self.assertIsNone(restarted.profiles.read_dispatch_marker("agentic"))

    async def test_result_idempotency_never_accepts_a_changed_answer(self):
        await self._start()
        first = await self._event()
        self._reply(first.seq, permit=True)
        second = await self._event(after=first.seq)
        self._reply(second.seq, result=self._business_result())
        self.assertTrue(self._reply(second.seq, result=self._business_result()).accepted)
        with self.assertRaises(ServiceError) as conflict:
            self._reply(second.seq, result={"rows": [2]})
        self.assertEqual(conflict.exception.code, "sdk_reply_conflict")
        with self.assertRaises(ValidationError):
            SdkAttemptReply(**self.reference.model_dump(), seq=1, permit=1)

    async def test_ambiguous_business_can_finish_after_asking_for_clarification(self):
        self.child.ambiguous = True
        await self._start()
        self._reply((await self._event()).seq, permit=True)
        self._reply((await self._event(after=1)).seq, result=self._business_result())
        self._reply((await self._event(after=2)).seq, permit=True)
        self.assertEqual((await self._event(after=3)).kind, "answer")
        self.assertEqual(self.child.provider_permits, [1, 2])

    async def test_business_reads_allows_a_text_turn_with_a_single_permit_and_no_tools(self):
        self._select_business_reads(())
        self.child.tool_names = ()
        await self._start()
        first = await self._event()
        self.assertEqual(first.kind, "dispatch")
        self._reply(first.seq, permit=True)
        terminal = await self._event(after=first.seq)
        self.assertEqual(terminal.kind, "answer")
        self.assertEqual(terminal.proof.outcome, "completed")
        self.assertEqual(self.child.provider_permits, [1])

    async def test_media_probe_is_qualified_by_exact_ack_after_restart(self):
        self.child.tool_names = ()
        source = b"synthetic original"
        initial = self.request.model_dump()
        initial.update(tool_profile="business_reads", tools=[], configuration_generation="e" * 64, attachments=[{
            "kind": "image", "media_type": "image/png", "sha256": sha256(source).hexdigest(),
            "content_base64": b64encode(source).decode(),
        }])
        self.request = SdkChatStart.model_validate(initial)
        with self.assertRaises(ServiceError) as unqualified:
            await self._start()
        self.assertEqual(unqualified.exception.code, "attachment_adapter_unverified")
        self.request = SdkChatStart.model_validate({**initial, "attachment_probe": {
            "expected_answer_sha256": sha256(b"Observed prices").hexdigest(),
        }})
        await self._start(_Inspection(self.root / "decoded"))
        self._reply((await self._event()).seq, permit=True)
        answer = await self._event(after=1)
        restarted = self._sessions()
        obs = SdkChatObserve(model_id=self.request.model_id, effort_id=self.request.effort_id, configuration_generation="e" * 64)
        raw = {"event": "observation", "authenticated": True, "model_present": True,
               "effort_serializable": True, "reason": "observed", "generative": False}
        with patch.object(restarted, "_metadata", return_value=(raw, self.reference.resource_key, self.reference.session_generation)):
            self.assertEqual((await restarted.observe(obs)).attachment_media_types, [])
            ack = AcknowledgeAttempt(**self.reference.model_dump(), terminal_proof_id=answer.proof.terminal_proof_id)
            self.assertTrue(restarted.acknowledge(self.attempt, ack).acknowledged)
            self.assertEqual((await restarted.observe(obs)).attachment_media_types, ["image/png"])
            for changed in ({"configuration_generation": "d" * 64}, {"effort_id": "high"}, {"model_id": "other"}):
                self.assertEqual((await restarted.observe(obs.model_copy(update=changed))).attachment_media_types, [])

    async def test_default_product_lookup_still_requires_a_business_callback(self):
        self.child.tool_names = ()
        await self._start()
        self._reply((await self._event()).seq, permit=True)
        await asyncio.wait_for(self.sessions.jobs[self.attempt].task, 1)
        proof = self.sessions.reconcile(self.attempt, self.reference)
        self.assertEqual(proof.outcome, "abandoned_unknown")

    async def test_business_reads_can_repeat_a_frozen_tool_with_another_call_id(self):
        name = "nodia_read_activity"
        self._select_business_reads((name,))
        self.child.tool_names = (name, name)
        await self._start()
        call_ids = []
        for cursor in range(5):
            event = await self._event(after=cursor)
            if event.kind == "dispatch":
                self._reply(event.seq, permit=True)
            else:
                self.assertEqual(event.name, name)
                call_ids.append(event.call_id)
                self._reply(event.seq, result={"data": [{"id": event.call_id}]})
        self.assertEqual(call_ids, ["opaque-1", "opaque-2"])
        self.assertEqual((await self._event(after=5)).kind, "answer")
        self.assertEqual(self.child.provider_permits, [1, 2, 3])

    async def test_business_reads_rejects_a_callback_outside_the_frozen_snapshot(self):
        self._select_business_reads(("nodia_read_activity",))
        self.child.tool_names = ("nodia_another_read",)
        await self._start()
        self._reply((await self._event()).seq, permit=True)
        await asyncio.wait_for(self.sessions.jobs[self.attempt].task, 1)
        poll = self.sessions.poll(self.attempt, SdkAttemptPoll(**self.reference.model_dump(), after=1))
        self.assertEqual((poll.state, poll.events), ("unknown", []))
        self.assertEqual(self.child.provider_permits, [1])

    async def test_business_reads_rejects_a_second_callback_with_a_duplicate_call_id(self):
        name = "nodia_read_activity"
        self._select_business_reads((name,))
        self.child.tool_names = (name, name)
        self.child.duplicate_id = True
        await self._start()
        self._reply((await self._event()).seq, permit=True)
        self._reply((await self._event(after=1)).seq, result={"data": []})
        self._reply((await self._event(after=2)).seq, permit=True)
        await asyncio.wait_for(self.sessions.jobs[self.attempt].task, 1)
        poll = self.sessions.poll(self.attempt, SdkAttemptPoll(**self.reference.model_dump(), after=3))
        self.assertEqual((poll.state, poll.events), ("unknown", []))
        self.assertEqual(self.child.provider_permits, [1, 2])

    async def test_business_reads_rejects_a_tool_callback_on_the_final_dispatch(self):
        name = "nodia_read_activity"
        self._select_business_reads((name,))
        self.child.tool_names = (name, name, name)
        await self._start()
        for cursor in range(5):
            event = await self._event(after=cursor)
            if event.kind == "dispatch":
                self._reply(event.seq, permit=True)
            else:
                self._reply(event.seq, result={"data": []})
        await asyncio.wait_for(self.sessions.jobs[self.attempt].task, 1)
        poll = self.sessions.poll(self.attempt, SdkAttemptPoll(**self.reference.model_dump(), after=5))
        self.assertEqual((poll.state, poll.events), ("unknown", []))
        self.assertEqual(self.child.provider_permits, [1, 2, 3])


class SdkChatCatalogTests(unittest.TestCase):
    def test_default_profile_preserves_the_exact_product_catalog(self):
        base = dict(model_id="catalog-test-model", effort_id="medium", canonical_prompt="List products", timeout_seconds=8)
        command = SdkChatExecuteRequest(**base, tools=_descriptors(PRODUCT_CATALOG_TOOLS))
        self.assertEqual(command.tool_profile, "product_catalog_reads")
        with self.assertRaises(ValidationError):
            SdkChatExecuteRequest(**base, tools=_descriptors(("nodia_read_activity",)))

    def test_business_catalog_accepts_up_to_sixteen_distinct_registered_names(self):
        base = dict(model_id="catalog-test-model", effort_id="medium", canonical_prompt="Read records",
                    timeout_seconds=8, tool_profile="business_reads")
        names = tuple(f"nodia_read_{index}" for index in range(16))
        command = SdkChatExecuteRequest(**base, tools=_descriptors(names))
        self.assertEqual(tuple(tool.name for tool in command.tools), names)
        for rejected in (
            names + ("nodia_extra",),
            (names[0], names[0]),
            ("read_file",),
            ("nodia_" + "a" * 59,),
            ("nodia_products_prepare_update",),
        ):
            with self.subTest(names=rejected), self.assertRaises(ValidationError):
                SdkChatExecuteRequest(**base, tools=_descriptors(rejected))

    def test_product_proposal_requires_its_named_preparer_and_allows_only_its_lookups(self):
        base = dict(model_id="catalog-test-model", effort_id="medium", canonical_prompt="Prepare the update",
                    timeout_seconds=8, tool_profile="product_update_proposal")
        preparer = "nodia_products_prepare_update"
        allowed = ("nodia_products_get", preparer)
        command = SdkChatExecuteRequest(**base, tools=_descriptors(allowed))
        self.assertEqual(tuple(tool.name for tool in command.tools), allowed)
        for rejected in (
            ("nodia_products_get",),
            (preparer, "nodia_products_prepare_create"),
            (preparer, "nodia_sales_prepare_create"),
        ):
            with self.subTest(names=rejected), self.assertRaises(ValidationError):
                SdkChatExecuteRequest(**base, tools=_descriptors(rejected))

    def test_closed_non_https_schema_ids_belong_to_their_published_tools(self):
        for name, schema_id in (
            ("nodia_products_export_csv", "nodia-ai-artifacts/1"),
            ("nodia_providers_export_csv", "nodia-ai-artifacts/1"),
            ("nodia_invoices_file", "nodia-ai-artifacts/1"),
            ("nodia_invoices_ocr", "urn:nodia:ai:invoice-ocr:v1"),
        ):
            with self.subTest(tool=name):
                descriptor = _descriptors((name,))[0]
                schema = {**descriptor["input_schema"], "$id": schema_id}
                SdkChatToolDescriptor(**{**descriptor, "input_schema": schema})
                with self.assertRaises(ValidationError):
                    SdkChatToolDescriptor(**{**descriptor, "name": "nodia_businesses_list", "input_schema": schema})
                with self.assertRaises(ValidationError):
                    SdkChatToolDescriptor(**{**descriptor, "input_schema": {**schema, "properties": {
                        "bad": {"$ref": "https://example.invalid/schema"},
                    }}})

    def test_attachment_requires_canonical_bytes_hash_and_matching_kind(self):
        source = b"a"
        record = {"kind": "image", "media_type": "image/png", "sha256": sha256(source).hexdigest(), "content_base64": "YQ=="}
        self.assertEqual(SdkChatAttachment(**record).original_bytes(), source)
        with self.assertRaises(ValidationError):
            SdkChatAttachment(**{**record, "kind": "audio"})
        for invalid in ({"content_base64": "YR=="}, {"content_base64": "####"}, {"sha256": "c" * 64}):
            with self.subTest(invalid=invalid), self.assertRaisesRegex(ValueError, "^attachment_invalid$"):
                SdkChatAttachment(**{**record, **invalid}).original_bytes()


class SdkChatRouteTests(AppTestCase):
    def test_sdk_routes_require_service_identity_before_validating_payload(self):
        payload = {"model_id": "catalog-test-model", "effort_id": "medium"}
        self.assertEqual(self.client.post(PREFIX + "/observe", json=payload).status_code, 401)
        wrong = {"X-Nodia-Service-Token": "0" * 64}
        self.assertIn(self.client.post(PREFIX + "/observe", json=payload, headers=wrong).status_code, (401, 403))
        result = self.client.post(PREFIX + "/observe", json=payload, headers=HEADERS)
        self.assertEqual(result.status_code, 200)
        self.assertEqual(result.json()["reason"], "runtime_unconfigured")
        self.assertIsNone(result.json()["session_generation"])

    def test_sdk_routes_reject_ambiguous_reply_before_interpreting_permit(self):
        response = self.client.post(
            PREFIX + "/attempts/" + str(uuid4()) + "/reply",
            headers={**HEADERS, "Content-Type": "application/json"},
            content='{"permit":true,"permit":false}',
        )
        self.assertEqual(response.status_code, 422)
