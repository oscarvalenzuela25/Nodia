"""Isolated Gemini SDK chat child. Only its supervisor owns dispatch and results."""

import argparse
import asyncio
import contextlib
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
import os
from pathlib import Path
import secrets
import select
import sys
from threading import Lock
import time
from typing import BinaryIO
from uuid import uuid4

# The supervisor uses -I. Only add the immutable source directory, not cwd.
if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))

from sdk_chat_contract import (
    MAX_DISPATCHES,
    MAX_SDK_START_BYTES,
    MAX_TOOL_BYTES,
    MAX_TURN_BYTES,
    SdkChatExecuteRequest,
    SdkChatHostCommand,
    SdkChatSelection,
    wire_bytes,
)
from sdk_chat_guard import FINISH, TOOL_TICKET, SdkChatGuard, sdk_failure_code, strict_wire_json, tool_validators
from teacher_sdk_host import (
    __file__ as _HELPER_FILE,
    DiscardOutput,
    SilentAuthRequired,
    clean_environment,
    fetch_catalog,
    oauth_manager,
    observe as observe_selection,
    owned_temporary_directory,
    private_profile,
    safe_digest,
    safe_file,
    selection_matches,
    step_projection,
)
from teacher_sdk_policy import TeacherSDKHostRequest, SDKPolicyError, canonical_hash, make_sdk_config, source_finish

_PIPE_LIMIT = MAX_TOOL_BYTES + 1024
_PINNED_HELPERS = {"teacher_sdk_host.py", "teacher_sdk_policy.py", "teacher_sdk_guard.py"}


def verified_assets(manifest: Path, digest: str) -> Path:
    # The SDK package owns root-protected Host assets. The application image
    # carries identical helpers under its own uid, so use the packaged verifier
    # for the root-ownership check and verify our imported copies by content.
    raw = safe_file(manifest, 65536)
    if sha256(raw).hexdigest() != digest:
        raise SDKPolicyError("sdk_manifest_changed")
    definition = strict_wire_json(raw)
    pins = definition.get("host_source_pins") if isinstance(definition, dict) else None
    if (not isinstance(pins, dict) or set(pins) != _PINNED_HELPERS
            or definition.get("sdk_version") != "0.1.23"):
        raise SDKPolicyError("sdk_version_unsupported")
    bundled = manifest.parent / "host"
    source = Path(_HELPER_FILE).resolve().parent
    for name, expected in pins.items():
        if safe_digest(bundled / name, 131072)[0] != expected:
            raise SDKPolicyError("sdk_host_changed")
        with (source / name).open("rb") as stream:
            value = stream.read(131073)
        if len(value) > 131072 or sha256(value).hexdigest() != expected:
            raise SDKPolicyError("sdk_host_changed")
    spec = spec_from_file_location("_nodia_pinned_teacher_sdk", bundled / "teacher_sdk_host.py")
    if spec is None or spec.loader is None:
        raise SDKPolicyError("sdk_runtime_unavailable")
    packaged_host = module_from_spec(spec)
    spec.loader.exec_module(packaged_host)
    _, binary, _ = packaged_host.assets(manifest, digest)
    return binary


class Pipe:
    """One request in flight. EOF, frame mismatch and deadline all fail closed."""

    def __init__(self, incoming: BinaryIO, outgoing: BinaryIO) -> None:
        self._input = incoming.fileno()
        self._output = outgoing.fileno()
        self._seq = 0
        # Dispatch is requested by the HTTP thread. Tool results come from an
        # SDK coroutine, and neither can read a reply meant for the other.
        self._lock = Lock()

    @staticmethod
    def _ready(fd: int, until: float, read: bool) -> None:
        remaining = until - time.monotonic()
        if remaining <= 0:
            raise SDKPolicyError("channel_timeout")
        reads, writes, _ = select.select([fd] if read else [], [] if read else [fd], [], remaining)
        if not (reads if read else writes):
            raise SDKPolicyError("channel_timeout")

    def receive(self, maximum: int, timeout: float) -> object:
        until = time.monotonic() + timeout
        frame = bytearray()
        while True:
            self._ready(self._input, until, read=True)
            chunk = os.read(self._input, min(65536, maximum - len(frame) + 1))
            if not chunk:
                raise SDKPolicyError("channel_closed")
            frame.extend(chunk)
            if len(frame) > maximum:
                raise SDKPolicyError("channel_limit")
            newline = frame.find(b"\n")
            if newline >= 0:
                if newline != len(frame) - 1:
                    raise SDKPolicyError("channel_framing")
                return strict_wire_json(bytes(frame))

    def emit(self, value: dict[str, object], timeout: float) -> None:
        until = time.monotonic() + timeout
        frame = memoryview(wire_bytes(value) + b"\n")
        if len(frame) > MAX_TURN_BYTES:
            raise SDKPolicyError("channel_limit")
        while frame:
            self._ready(self._output, until, read=False)
            sent = os.write(self._output, frame[:4096])
            if not sent:
                raise SDKPolicyError("channel_closed")
            frame = frame[sent:]

    def exchange(self, kind: str, fields: dict[str, object], command: TeacherSDKHostRequest) -> dict[str, object]:
        with self._lock:
            self._seq += 1
            self.emit({"seq": self._seq, "kind": kind, **fields}, command.remaining())
            reply = self.receive(_PIPE_LIMIT, command.remaining())
            expected_field = "permit" if kind == "dispatch" else "result"
            if (not isinstance(reply, dict) or set(reply) != {"seq", expected_field}
                    or type(reply["seq"]) is not int or reply["seq"] != self._seq):
                raise SDKPolicyError("channel_reply_unbound")
            return reply


def _usable_profile(profile: Path, manager_factory):
    try:
        return manager_factory(private_profile(profile))
    except (OSError, ValueError):
        raise SilentAuthRequired("session_required") from None


def _catalog(profile: Path) -> dict[str, object]:
    from google3.cloud.developer_experience.antigravity_extensions.acp_server import useragent

    result = {"authenticated": None, "models": [], "reason": "auth_unavailable", "generative": False}
    try:
        manager = _usable_profile(profile, oauth_manager)
        token = manager.get_access_token()
    except SilentAuthRequired:
        return {**result, "authenticated": False, "reason": "session_required"}
    except Exception:
        return result
    try:
        catalog = fetch_catalog(manager, token, useragent.default_user_agent())
        selection_matches(catalog, "")  # Validate the entire published sort/model shape.
        ids = {model for order in catalog["agentModelSorts"] for group in order["groups"] for model in group["modelIds"]}
        models = []
        for model_id in sorted(ids & catalog["models"].keys()):
            metadata = catalog["models"][model_id]
            if metadata.get("disabled") is True:
                continue
            try:
                SdkChatSelection(model_id=model_id, effort_id=None)
            except ValueError:
                continue
            label = metadata.get("displayName")
            if (not isinstance(label, str) or not label.isprintable()
                    or not 0 < len(label.encode("utf-8")) <= 1024):
                label = None
            models.append({"id": model_id, "display_name": label})
    except Exception:
        return {**result, "authenticated": True, "reason": "catalog_unavailable"}
    return {**result, "authenticated": True, "models": models, "reason": "observed"}


def _execute_terminal(code: str = "sdk_execution_failed") -> dict[str, object]:
    return {"kind": "terminal", "outcome": "abandoned_unknown", "text": None,
            "provider_dispatches": 0, "known_child_closed": False, "failure_code": code}


async def _run_sdk(config, guard: SdkChatGuard, command: TeacherSDKHostRequest, process_observer, media) -> str:
    from google.antigravity import Agent

    async with Agent(config) as agent:
        process_observer(agent.conversation.connection._process)
        history_before = len(agent.conversation.history)
        prompt = [command.prompt, *media] if media else command.prompt
        response = await asyncio.wait_for(agent.chat(prompt), command.remaining())

        async def consume():
            count = 0
            async for _ in response.chunks:
                count += 1
                if count > 4096:
                    raise SDKPolicyError("output_limit")
            return await response.structured_output()

        result = await asyncio.wait_for(consume(), command.remaining())
        proof = source_finish(result, step_projection(agent.conversation.history, agent.conversation.conversation_id),
                              guard.finish_hash(), response.stop_reason.value, history_before, 1)
        return proof.text


def _install_tools(config, guard: SdkChatGuard, command: TeacherSDKHostRequest, pipe: Pipe) -> None:
    from google.antigravity import types
    from google.antigravity.connections.local.local_connection import callable_to_tool_proto
    from google.antigravity.hooks import policy
    from google.antigravity.hooks.hooks import post_tool_call, pre_tool_call_decide
    from google.antigravity.tools.tool_runner import ToolWithSchema

    @pre_tool_call_decide
    def before(data):
        ticket = guard.bind_hook(data.name, data.args, data.id, data.step_id, data.server_name)
        return types.HookResult(modified_args={TOOL_TICKET: ticket}) if ticket else types.HookResult()

    @post_tool_call
    def after(data):
        guard.acknowledge_hook(data.name, data.id, data.error)

    def register(tool):
        name = tool["name"]

        async def callback(**kwargs):
            try:
                call_id, original_arguments = guard.take_callback(name, kwargs.get(TOOL_TICKET))
                reply = await asyncio.to_thread(
                    pipe.exchange, "tool_call", {"call_id": call_id, "name": name, "arguments": original_arguments}, command)
                return guard.accept_result(name, call_id, reply["result"])
            except asyncio.CancelledError:
                guard.fail("sdk_callback_cancelled")
                raise
            except Exception as error:
                guard.fail(sdk_failure_code(error, "sdk_callback_failed"))
                raise

        callback.__name__ = name
        callback.__doc__ = tool["description"]
        wrapped = ToolWithSchema(callback, tool["inputSchema"])
        declaration = callable_to_tool_proto(wrapped)
        if (declaration.name != name or canonical_hash(strict_wire_json(declaration.parameters_json_schema.encode("utf-8")))
                != canonical_hash(tool["inputSchema"])):
            raise SDKPolicyError("sdk_catalog_invalid")
        return wrapped

    config.tools = [register(tool) for tool in guard.tools if tool["name"] != FINISH]
    config.hooks = [before, after]
    config.policies = [policy.allow(tool["name"]) for tool in guard.tools] + [policy.deny("*")]
    config.budget_config = types.BudgetConfig(max_model_calls=MAX_DISPATCHES, max_tool_calls=MAX_DISPATCHES)


async def execute(request: SdkChatExecuteRequest, profile: Path, binary: Path, pipe: Pipe, *,
                  manager_factory=oauth_manager, catalog_fetch=fetch_catalog, session=None) -> dict[str, object]:
    """Run one attempt with the SDK, the private profile and the pipe owner."""
    from google.antigravity import types
    from google3.cloud.developer_experience.antigravity_extensions.acp_server import useragent

    terminal = _execute_terminal()
    try:
        media = [types.from_bytes(item.original_bytes(), item.media_type) for item in request.attachments]
    except ValueError:
        return _execute_terminal("attachment_invalid")
    descriptor = request.model_dump(exclude={"attachments"})
    if request.attachments:
        descriptor["attachments"] = [item.model_dump(exclude={"content_base64"}) for item in request.attachments]
    command = SdkChatHostCommand(
        contract="teacher-sdk-host/1", operation_id=str(uuid4()), request_hash=canonical_hash(descriptor),
        host_nonce=secrets.token_hex(16), model_id=request.model_id, effort_id=request.effort_id,
        prompt=request.canonical_prompt,
        deadline_at=(datetime.now(timezone.utc) + timedelta(seconds=request.timeout_seconds)).isoformat(),
    )
    tools = [tool.descriptor() for tool in request.tools]
    if command.effort_id is not None:
        types.ThinkingLevel(command.effort_id)
    validators = tool_validators(tools)
    guard = None
    process = None
    answer = None
    original_cwd = Path.cwd()

    def observe_process(child) -> None:
        nonlocal process
        process = child

    def authorize(ordinal: int) -> None:
        reply = pipe.exchange("dispatch", {"ordinal": ordinal}, command)
        if reply.get("permit") is not True:
            raise SDKPolicyError("provider_dispatch_denied")

    with owned_temporary_directory("nodia-chat-sdk-") as directory:
        home = directory / "HOME"
        home.mkdir(mode=0o700)
        clean_environment(home, binary)
        os.chdir(directory)
        try:
            manager = _usable_profile(profile, manager_factory)
            token = await asyncio.to_thread(manager.get_access_token)
            agent = useragent.default_user_agent()
            observed = await asyncio.to_thread(catalog_fetch, manager, token, agent)
            if not selection_matches(observed, command.model_id):
                raise SDKPolicyError("model_not_offered")
            command.remaining()
            guard = SdkChatGuard(command, tools, base=manager.endpoint_url, project=manager.project_id, token=token,
                                 user_agent=agent, authorize=authorize, validators=validators, session=session,
                                 attachments=tuple(request.attachments))
            endpoint = guard.start()
            config = make_sdk_config(command, endpoint, guard.incoming_token, guard.binding, str(directory), str(uuid4()))
            _install_tools(config, guard, command, pipe)
            answer = await _run_sdk(config, guard, command, observe_process, media)
        except Exception as error:
            # Only policy-owned codes cross this boundary. Provider bodies and
            # exception text may contain user or account data.
            code = ("session_required" if isinstance(error, SilentAuthRequired)
                    else sdk_failure_code(error, "sdk_execution_failed"))
            terminal["failure_code"] = code
            if guard is not None:
                guard.fail(code)
        finally:
            try:
                if guard is not None:
                    await asyncio.to_thread(guard.close)
                    terminal["provider_dispatches"] = guard.provider_dispatches
            finally:
                os.chdir(original_cwd)
    terminal["known_child_closed"] = (process is not None and process.poll() is not None
                                     and not (Path("/proc") / str(process.pid) / "stat").exists())
    if (answer is not None and terminal["known_child_closed"] and guard is not None and not guard.failed
            and guard.finish_hash() == canonical_hash({"text": answer})):
        terminal.update(outcome="completed", text=answer)
        terminal.pop("failure_code")
    elif guard is not None and guard.failure_code is not None:
        terminal["failure_code"] = guard.failure_code
    elif answer is not None and not terminal["known_child_closed"]:
        terminal["failure_code"] = "sdk_child_close_unverified"
    return terminal


def main() -> int:
    parser = argparse.ArgumentParser()
    actions = parser.add_mutually_exclusive_group(required=True)
    actions.add_argument("--execute", action="store_true")
    actions.add_argument("--observe", action="store_true")
    actions.add_argument("--catalog", action="store_true")
    parser.add_argument("--profile", type=Path, required=True)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--manifest-sha256", required=True)
    argv = parser.parse_args()
    pipe = Pipe(sys.stdin.buffer, sys.stdout.buffer)
    metadata = {"authenticated": None, "reason": "runtime_unavailable", "generative": False}
    result = _execute_terminal() if argv.execute else (
        {**metadata, "models": []} if argv.catalog else
        {**metadata, "event": "observation", "model_present": None, "effort_serializable": False})
    stage = "invalid_input"
    try:
        payload = pipe.receive(MAX_SDK_START_BYTES if argv.execute else 16384, 15 if argv.execute else 5)
        if argv.catalog and payload != {}:
            raise SDKPolicyError("channel_framing")
        command = (SdkChatExecuteRequest.model_validate(payload) if argv.execute else
                   SdkChatSelection.model_validate(payload) if argv.observe else None)
        stage = "sdk_runtime_unavailable"
        with contextlib.redirect_stdout(DiscardOutput()), contextlib.redirect_stderr(DiscardOutput()):
            binary = verified_assets(argv.manifest, argv.manifest_sha256)
            if argv.execute:
                result = asyncio.run(execute(command, argv.profile, binary, pipe))
            else:
                with owned_temporary_directory("nodia-chat-sdk-meta-") as directory:
                    clean_environment(directory, binary)
                    if argv.catalog:
                        result = _catalog(argv.profile)
                    else:
                        result = observe_selection({"contract": "teacher-sdk-host/1", **command.model_dump()}, argv.profile)
    except Exception as error:
        if argv.execute:
            result = _execute_terminal(sdk_failure_code(error, stage))
    try:
        pipe.emit(result, 1)
    except (OSError, SDKPolicyError):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
