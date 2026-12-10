"""GTC-01 loopback probe for the pinned Gemini Agentic tool transport."""

import argparse
import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from importlib.metadata import version
import json
import os
from pathlib import Path
import secrets
import select
import sys
import tempfile
import threading
import time
import traceback
from uuid import UUID, uuid4

from google.antigravity import Agent, types
from google.antigravity.connections.local.local_connection import callable_to_tool_proto
from google.antigravity.hooks import policy
from google.antigravity.hooks.hooks import post_tool_call, pre_tool_call_decide
from google.antigravity.tools.tool_runner import ToolWithSchema
from jsonschema import Draft202012Validator

from sdk_chat_catalog import compose_sdk_chat_tools
from teacher_sdk_host import clean_environment, step_projection
from teacher_sdk_policy import (
    SCHEMA,
    TeacherSDKHostRequest,
    canonical_hash,
    make_sdk_config,
    source_finish,
    strict_json,
)


TOOL_NAMES = ("nodia_businesses_list", "nodia_products_list")
FINISH = "finish"
MARKER = "_nodia_fixture_ticket"
PIPE_MAX_BYTES = 65_536
PIPE_TIMEOUT_SECONDS = 8
MODEL = "gemini-synthetic-offline-fixture"
FINISH_DESCRIPTION = (
    "Finish your task and end the interaction. Don't call this tool unless you are confident that "
    "your solution is correct, for example after you've written tests, executed them, and verified "
    "the task is complete."
)
EFFORT = types.ThinkingLevel.MEDIUM.value
MODEL_PATH = f"/v1beta/models/{MODEL}:streamGenerateContent?alt=sse"


@dataclass
class ObservedCall:
    name: str
    arguments: dict
    provider_id: str | None
    sdk_id: str | None = None
    ticket: str | None = None
    tool_result: dict | None = None
    callback_received: bool = False
    result_received: bool = False


def gateway_exchange(call: ObservedCall) -> dict:
    event = {"event": "tool_call", "callId": call.sdk_id, "name": call.name, "arguments": call.arguments}
    print(json.dumps(event, ensure_ascii=False), flush=True)
    deadline = time.monotonic() + PIPE_TIMEOUT_SECONDS
    fd = sys.stdin.buffer.fileno()
    line = bytearray()
    while not line.endswith(b"\n"):
        remaining = deadline - time.monotonic()
        if remaining <= 0 or not select.select([fd], [], [], remaining)[0]:
            raise TimeoutError("gateway_fixture_timeout")
        chunk = os.read(fd, min(4096, PIPE_MAX_BYTES + 1 - len(line)))
        if not chunk:
            raise EOFError("gateway_fixture_closed")
        line.extend(chunk)
        if len(line) > PIPE_MAX_BYTES or (b"\n" in line and not line.endswith(b"\n")):
            raise ValueError("gateway_fixture_framing")
    reply = strict_json(bytes(line))
    if not (isinstance(reply, dict) and reply.get("callId") == call.sdk_id):
        raise ValueError("gateway_fixture_binding")
    if set(reply) == {"callId", "error"}:
        raise RuntimeError("gateway_fixture_rejected")
    if set(reply) != {"callId", "result"} or not isinstance(reply["result"], dict):
        raise ValueError("gateway_fixture_reply")
    return reply["result"]


def check_gateway_result(name: str, result: dict) -> None:
    rows = result["data"]
    if name == TOOL_NAMES[0]:
        assert len(rows) == result["meta"]["total_items"] == 1
        assert rows[0]["name"] == "Synthetic local"
        assert str(UUID(rows[0]["id"])) == rows[0]["id"]
    else:
        amounts = [(row["name"], row["effective_price"], row["price_source"]) for row in rows]
        assert amounts == [("Arroz", "1200", "offer"), ("Muestra", "0", "regular")]
        assert result["meta"]["total_items"] == 2


class LoopbackPeer:
    """Serial model responses and synthetic tool results for a single attempt."""

    def __init__(self, tools: list[dict], responses: list[dict], gateway: bool):
        self.tools = tools
        self.responses = responses
        self.gateway = gateway
        self.schemas = {tool["name"]: tool["inputSchema"] for tool in tools}
        self.validators = {name: Draft202012Validator(schema) for name, schema in self.schemas.items()}
        self.calls: list[ObservedCall] = []
        self.ids: set[str] = set()
        self.posts = 0
        self.rejections = 0
        self.binding = secrets.token_hex(16)
        self.token = secrets.token_hex(32)
        self.lock = threading.Lock()
        self.original_modes: list[str] = []

    def provider_reply(self, payload: dict) -> bytes | None:
        with self.lock:
            self.posts += 1
            assert self.posts <= len(self.responses), "unexpected additional POST"
            self.original_modes.append(payload["toolConfig"]["functionCallingConfig"]["mode"])
            assert payload["generationConfig"]["thinkingConfig"]["thinkingLevel"] == EFFORT
            composed = compose_sdk_chat_tools(payload, self.tools)
            assert composed["toolConfig"]["functionCallingConfig"]["mode"] == "AUTO"
            declarations = [item for group in composed["tools"] for item in group["functionDeclarations"]]
            assert {item["name"]: item["parametersJsonSchema"] for item in declarations} == self.schemas

            # The provider receives each completed call exactly once in the next cumulative
            # history, with no internal ticket and no change to its original arguments.
            parts = [
                part for message in composed["contents"] for part in message["parts"]
            ]
            prior_calls = [part["functionCall"] for part in parts if "functionCall" in part]
            prior_results = [part["functionResponse"] for part in parts if "functionResponse" in part]
            assert len(prior_calls) == len(prior_results) == len(self.calls)
            for call, request, result in zip(self.calls, prior_calls, prior_results):
                assert call.result_received
                assert request["id"] == result["id"] == call.sdk_id
                assert request["name"] == result["name"] == call.name
                assert canonical_hash(request["args"]) == canonical_hash(call.arguments)
                output = result["response"]["output"]
                _, start, output = output.partition("```json\n")
                result_text, end, _ = output.partition("\n```")
                assert start and end and strict_json(result_text) == call.tool_result
            assert MARKER not in json.dumps(composed)

            # Reserve the next synthetic response before returning it. Capture the
            # decoded raw SSE call before localharness can remove metadata or alter types.
            supplied_call = self.responses[self.posts - 1]
            if self.gateway and supplied_call["name"] == TOOL_NAMES[1]:
                business_id = self.calls[0].tool_result["data"][0]["id"]
                args = supplied_call["args"]
                supplied_call = {**supplied_call, "args": {**args, "q": {**args["q"], "business_id_eq": business_id}}}
            reply = {
                "candidates": [{
                    "content": {"role": "model", "parts": [
                        {"functionCall": supplied_call},
                    ]},
                    "finishReason": "STOP",
                    "index": 0,
                }],
                "usageMetadata": {"promptTokenCount": 10, "candidatesTokenCount": 3, "totalTokenCount": 13},
                "modelVersion": MODEL,
            }
            raw = json.dumps(reply, ensure_ascii=False).encode("utf-8")
            call = strict_json(raw)["candidates"][0]["content"]["parts"][0]["functionCall"]
            if not self.validators[call["name"]].is_valid(call["args"]):
                self.rejections += 1
                return None
            self.calls.append(ObservedCall(call["name"], call["args"], call.get("id")))
            return b"data: " + raw + b"\n\n"

    def before_tool(self, data: types.ToolCall) -> types.HookResult:
        with self.lock:
            call = self.calls[-1]
            assert data.name == call.name and data.server_name is None
            assert data.id and data.step_id and call.sdk_id is None and data.id not in self.ids
            assert call.provider_id is None or data.id == call.provider_id
            assert canonical_hash(data.args) == canonical_hash(call.arguments)
            call.sdk_id = data.id
            self.ids.add(data.id)
            if call.name == FINISH:
                return types.HookResult()
            call.ticket = secrets.token_hex(16)
            return types.HookResult(modified_args={MARKER: call.ticket})

    def after_tool(self, data: types.ToolResult) -> None:
        with self.lock:
            call = self.calls[-1]
            assert call.name != FINISH and call.callback_received and not call.result_received
            assert data.name == call.name and data.id == call.sdk_id and data.error is None
            call.result_received = True

    def register(self, item: dict) -> ToolWithSchema:
        name = item["name"]

        async def callback(**kwargs):
            with self.lock:
                call = self.calls[-1]
                assert call.name == name and call.ticket and kwargs.get(MARKER) == call.ticket
                assert not call.callback_received and call.sdk_id
                assert type(kwargs["page"]) is float and type(call.arguments["page"]) is int
                call.callback_received = True
            if self.gateway:
                result = await asyncio.to_thread(gateway_exchange, call)
                check_gateway_result(name, result)
            else:
                result = {"result": f"synthetic:{call.name}"}
            with self.lock:
                call.tool_result = result
            return result

        callback.__name__ = name
        callback.__doc__ = item["description"]
        wrapped = ToolWithSchema(callback, item["inputSchema"])
        declaration = callable_to_tool_proto(wrapped)
        assert declaration.name == name and strict_json(declaration.parameters_json_schema) == item["inputSchema"]
        return wrapped


def handler_for(peer: LoopbackPeer, errors: list[Exception]):
    class Handler(BaseHTTPRequestHandler):
        def setup(self):
            super().setup()
            self.connection.settimeout(5)

        def log_message(self, *_args):
            pass

        def do_POST(self):
            try:
                assert self.path == MODEL_PATH
                assert self.headers["X-Nodia-Teacher-Token"] == peer.token
                assert self.headers["X-Nodia-Teacher-Binding"] == peer.binding
                length = int(self.headers["Content-Length"])
                assert 0 < length <= 800000
                result = peer.provider_reply(strict_json(self.rfile.read(length)))
                if result is None:
                    self.send_error(409)
                    return
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Content-Length", str(len(result)))
                self.end_headers()
                self.wfile.write(result)
            except Exception as error:
                errors.append(error)
                self.send_error(500)

    return Handler


async def run_agent(peer: LoopbackPeer, endpoint: str, work: Path, budget: int, expect_rejection: bool) -> dict:
    command = TeacherSDKHostRequest(
        contract="teacher-sdk-host/1", operation_id=str(uuid4()), request_hash="a" * 64,
        host_nonce="b" * 32, model_id=MODEL, effort_id=EFFORT, prompt="Synthetic fixture only",
        deadline_at=(datetime.now(timezone.utc) + timedelta(seconds=30)).isoformat(),
    )
    config = make_sdk_config(command, endpoint, peer.token, peer.binding, str(work), str(uuid4()))
    config.tools = [peer.register(tool) for tool in peer.tools if tool["name"] != FINISH]

    @pre_tool_call_decide
    def before_tool(data):
        return peer.before_tool(data)

    @post_tool_call
    def after_tool(data):
        peer.after_tool(data)

    config.hooks = [before_tool, after_tool]
    config.policies = [policy.allow(name) for name in peer.schemas] + [policy.deny("*")]
    config.budget_config = types.BudgetConfig(max_model_calls=budget, max_tool_calls=budget)
    async with Agent(config) as agent:
        process = agent.conversation.connection._process
        history_before = len(agent.conversation.history)
        response = await agent.chat(command.prompt)
        try:
            async for _chunk in response.chunks:
                pass
        except types.AntigravityExecutionError:
            if not expect_rejection or peer.rejections != 1:
                raise
            outcome = "wire_rejected"
            stop_reason = None
        else:
            assert not expect_rejection
            outcome = "completed"
            result = await response.structured_output()
            stop_reason = response.stop_reason.value
            finish = peer.calls[-1]
            assert finish.name == FINISH and finish.sdk_id and not finish.callback_received
            assert not finish.result_received
            steps = step_projection(agent.conversation.history, agent.conversation.conversation_id)
            proof = source_finish(result, steps, canonical_hash(finish.arguments), stop_reason, history_before, 1)
            assert proof.model_dump() == finish.arguments
    assert process.poll() is not None and not Path(f"/proc/{process.pid}").exists()
    return {"outcome": outcome, "sdk_stop_reason": stop_reason, "child_closed": True}


def exercise(tools: list[dict], work: Path, responses: list[dict], *,
             budget: int = 4, reject: bool = False, gateway: bool = False) -> dict:
    peer = LoopbackPeer(tools, responses, gateway)
    errors = []
    work.mkdir()
    with ThreadingHTTPServer(("127.0.0.1", 0), handler_for(peer, errors)) as server:
        server.daemon_threads = False
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            endpoint = f"http://127.0.0.1:{server.server_port}"
            result = asyncio.run(asyncio.wait_for(run_agent(peer, endpoint, work, budget, reject), 25))
        finally:
            server.shutdown()
            thread.join()
            if errors:
                raise errors[0]
    assert peer.posts == len(responses) and peer.original_modes == ["NONE"] * peer.posts
    assert peer.rejections == int(reject)
    assert len(peer.calls) == (0 if reject else len(responses))
    return {**result, "local_posts": peer.posts, "wire_rejections": peer.rejections,
            "tool_callbacks": sum(call.callback_received for call in peer.calls),
            "provider_ids_preserved": sum(call.provider_id is not None for call in peer.calls),
            "sdk_ids_assigned": sum(call.provider_id is None for call in peer.calls)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, required=True, help="Synthetic probe descriptor export from Nodia Server")
    parser.add_argument("--runtime", type=Path, default=Path("/opt/nodia/teacher-gemini-sdk/20261102-r01"))
    parser.add_argument("--gateway-stdio", action="store_true", help="Read synthetic results from the Gateway fixture over pipes")
    options = parser.parse_args()
    if not __debug__ or {path.name for path in Path("/sys/class/net").iterdir()} != {"lo"}:
        parser.error("Run without Python optimization in an isolated Linux container with --network none")
    runtime = options.runtime.resolve()
    manifest_bytes = (runtime / "runtime-manifest.json").read_bytes()
    manifest = strict_json(manifest_bytes)
    catalog_bytes = options.catalog.read_bytes()
    tools = strict_json(catalog_bytes)
    assert tuple(tool["name"] for tool in tools) == TOOL_NAMES
    tools = [*tools, {"name": FINISH, "description": FINISH_DESCRIPTION, "inputSchema": SCHEMA}]
    harness = runtime / "venv" / manifest["harness_relative_to_prefix"]
    assert sha256(harness.read_bytes()).hexdigest() == manifest["harness_sha256"]
    assert version("google-antigravity") == manifest["sdk_version"] == "0.1.23"

    businesses = {"name": TOOL_NAMES[0], "args": {"page": 1, "q": {"name_cont": "Árbol", "has_description_eq": False}}}
    products = {"name": TOOL_NAMES[1], "args": {
        "page": 1, "q": {"provider_id_in": ["9007199254740993"], "stock_gteq": 0.25}},
        "id": "fixture-model-products"}
    finish = {"name": FINISH, "args": {"text": "Synthetic finish"}}

    with tempfile.TemporaryDirectory(dir="/tmp") as directory:
        work = Path(directory)
        home = work / "home"
        home.mkdir(mode=0o700)
        clean_environment(home, harness)
        os.chdir(work)
        report = {
            "event": "probe_report",
            "catalog_sha256": sha256(catalog_bytes).hexdigest(),
            "manifest_sha256": sha256(manifest_bytes).hexdigest(),
            "harness_sha256": manifest["harness_sha256"],
            "sdk_version": manifest["sdk_version"],
            "synthetic_effort": EFFORT,
        }
        if options.gateway_stdio:
            businesses["args"] = {"q": {"name_cont": "Synthetic local"}, "page": 1, "limit": 1}
            products["args"] = {"q": {"s": "name asc"}, "page": 1, "limit": 5}
            report["gateway_reads_and_builtin_finish"] = exercise(
                tools, work / "gateway", [businesses, products, finish], gateway=True,
            )
            assert report["gateway_reads_and_builtin_finish"]["sdk_stop_reason"] == "UNSPECIFIED"
        else:
            report.update({
                "serial_reads_and_builtin_finish": exercise(tools, work / "serial", [businesses, products, finish]),
                "builtin_finish_at_model_limit": exercise(
                    tools, work / "model_limit", [businesses, products, finish], budget=3,
                ),
                "wrong_page_type": exercise(tools, work / "wrong_type",
                                            [{**businesses, "args": {"page": "1"}}], reject=True),
                "injected_metadata": exercise(tools, work / "metadata",
                                              [{**businesses, "args": {"page": 1, "toolAction": "Checking",
                                                                       "toolSummary": "Fixture"}}], reject=True),
            })
            assert report["serial_reads_and_builtin_finish"]["sdk_stop_reason"] == "UNSPECIFIED"
            assert report["builtin_finish_at_model_limit"]["sdk_stop_reason"] == "MAX_MODEL_CALLS_EXCEEDED"
    print(json.dumps(report, sort_keys=True))


if __name__ == "__main__":
    try:
        main()
    except Exception as error:
        frames = traceback.extract_tb(error.__traceback__)
        print(json.dumps({
            "outcome": "probe_failed",
            "error": type(error).__name__,
            "location": [f"{Path(frame.filename).name}:{frame.lineno}:{frame.name}" for frame in frames[-4:]],
        }), file=sys.stderr)
        raise SystemExit(1) from None
