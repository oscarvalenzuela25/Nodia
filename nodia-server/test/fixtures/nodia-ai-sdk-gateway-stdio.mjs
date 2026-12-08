// Optional JSONL peer for the disposable business-reads integration fixture.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { parseNodiaAiStrictJson } from '../../dist/nodia-ai-context/strict-json.js';

const maxFrameBytes = 16_384;
const maxStreamBytes = 131_072;
const digest = (value) => createHash('sha256').update(value).digest('hex');

async function* readJsonLines(stream) {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffered = Buffer.alloc(0);
  let bytes = 0;
  for await (const chunk of stream) {
    bytes += chunk.length;
    assert.ok(
      bytes <= maxStreamBytes,
      'SDK fixture event stream exceeded its byte limit',
    );
    buffered = Buffer.concat([buffered, chunk]);
    let newline = buffered.indexOf(10);
    while (newline >= 0) {
      assert.ok(
        newline > 0 && newline <= maxFrameBytes,
        'invalid SDK fixture frame length',
      );
      const value = parseNodiaAiStrictJson(
        decoder.decode(buffered.subarray(0, newline)),
      );
      assert.ok(
        value && typeof value === 'object' && !Array.isArray(value),
        'invalid SDK fixture event',
      );
      buffered = buffered.subarray(newline + 1);
      yield value;
      newline = buffered.indexOf(10);
    }
    assert.ok(
      buffered.length <= maxFrameBytes,
      'SDK fixture frame exceeded its byte limit',
    );
  }
  assert.equal(buffered.length, 0, 'unterminated SDK fixture frame');
}

async function exchange({
  executable,
  catalogFile,
  gateway,
  context,
  claim,
  expected,
}) {
  const timeout = AbortSignal.timeout(30_000);
  const child = spawn(executable, [catalogFile], {
    cwd: dirname(executable),
    env: { PATH: process.env.PATH ?? '' },
    shell: false,
    stdio: ['pipe', 'pipe', 'ignore'],
    signal: timeout,
    killSignal: 'SIGKILL',
  });
  let spawnFailed = false;
  child.stdin.on('error', () => {});
  child.on('error', () => {
    spawnFailed = true;
  });
  const close = new Promise((resolve) => child.once('close', resolve));
  const closePipes = () => {
    child.stdin.destroy();
    child.stdout.destroy();
  };
  timeout.addEventListener('abort', closePipes, { once: true });
  const calls = [];
  let report;
  try {
    for await (const event of readJsonLines(child.stdout)) {
      assert.ok(
        report === undefined,
        'unexpected event after SDK fixture report',
      );
      if (event.event === 'probe_report') {
        report = event;
        child.stdin.end();
        continue;
      }
      assert.ok(
        event.event === 'tool_call' &&
          isDeepStrictEqual(Object.keys(event).sort(), [
            'arguments',
            'callId',
            'event',
            'name',
          ]),
        'invalid SDK fixture tool call',
      );
      assert.ok(
        typeof event.callId === 'string' &&
          event.callId.trim() &&
          Buffer.byteLength(event.callId) <= 512 &&
          calls.every((call) => call.callId !== event.callId),
        'invalid or duplicate SDK fixture call ID',
      );
      const [name, args] = expected[calls.length] ?? [];
      assert.ok(
        event.name === name &&
          isDeepStrictEqual(structuredClone(event.arguments), args),
        'SDK fixture tool name or arguments differed from the expected sequence',
      );
      const call = { callId: event.callId, name, arguments: event.arguments };
      const result = await gateway.execute(claim, context, call);
      const reply = JSON.stringify({ callId: call.callId, result }) + '\n';
      assert.ok(
        Buffer.byteLength(reply) <= maxFrameBytes,
        'SDK fixture response exceeded its byte limit',
      );
      await new Promise((resolve, reject) =>
        child.stdin.write(reply, (error) =>
          error ? reject(error) : resolve(),
        ),
      );
      calls.push({ ...call, result });
    }
    const code = await close;
    assert.ok(
      !spawnFailed && !timeout.aborted && code === 0,
      'SDK fixture executable failed or timed out',
    );
    assert.equal(calls.length, expected.length);
    return { calls, report };
  } finally {
    timeout.removeEventListener('abort', closePipes);
    closePipes();
    if (child.exitCode === null && child.signalCode === null)
      child.kill('SIGKILL');
    await close;
  }
}

export async function runNodiaAiSdkGatewayProbe({
  executable,
  catalogFile,
  db,
  gateway,
  context,
  claim,
  businessId,
}) {
  const expected = [
    [
      'nodia_businesses_list',
      { q: { name_cont: 'Synthetic local' }, page: 1, limit: 1 },
    ],
    [
      'nodia_products_list',
      { q: { business_id_eq: businessId, s: 'name asc' }, page: 1, limit: 5 },
    ],
  ];
  const catalogStat = statSync(catalogFile);
  assert.ok(
    catalogStat.isFile() && catalogStat.size <= maxStreamBytes,
    'invalid SDK fixture catalog file',
  );
  const catalogBytes = readFileSync(catalogFile);
  const catalog = parseNodiaAiStrictJson(
    new TextDecoder('utf-8', { fatal: true }).decode(catalogBytes),
  );
  const descriptors = await gateway.descriptors(claim, context);
  assert.deepEqual(
    descriptors.map(({ name }) => name),
    expected.map(([name]) => name),
  );
  assert.ok(
    isDeepStrictEqual(structuredClone(catalog), descriptors),
    'SDK fixture catalog differs from ToolGateway',
  );
  const catalogHash = digest(catalogBytes);
  const { calls, report } = await exchange({
    executable,
    catalogFile,
    gateway,
    context,
    claim,
    expected,
  });
  assert.ok(
    report?.catalog_sha256 === catalogHash &&
      report.synthetic_effort === 'medium',
    'SDK fixture report did not bind the catalog and effort',
  );
  const proof = report.gateway_reads_and_builtin_finish;
  assert.ok(
    proof?.local_posts === 3 &&
      proof.tool_callbacks === calls.length &&
      proof.child_closed === true &&
      proof.outcome === 'completed' &&
      proof.sdk_stop_reason === 'UNSPECIFIED',
    'incomplete SDK fixture report',
  );

  assert.equal(calls[0].result.meta.total_items, 1);
  assert.equal(calls[0].result.data[0].id, businessId);
  const product = calls[1];
  assert.deepEqual(product.result.meta, {
    page: 1,
    limit: 5,
    total_items: 2,
    total_pages: 1,
  });
  assert.deepEqual(
    product.result.data.map((row) => [row.name, row.effective_price]),
    [
      ['Arroz', '1200'],
      ['Muestra', '0'],
    ],
  );
  const receipts = await db.query(
    'SELECT adapter_call_id,tool_name,state,public_result FROM nodia_ai_tool_calls WHERE run_id=$1',
    [claim.run.id],
  );
  assert.equal(receipts.length, calls.length);
  for (const call of calls) {
    const receipt = receipts.find(
      (item) => item.adapter_call_id === call.callId,
    );
    assert.equal(receipt?.tool_name, call.name);
    assert.equal(receipt.state, 'completed');
    assert.deepEqual(receipt.public_result, call.result);
  }

  const { name, arguments: args, callId } = product;
  await assert.rejects(
    () =>
      gateway.execute(claim, context, {
        callId: randomUUID(),
        name,
        arguments: { ...args, actor_id: '2' },
      }),
    /nodia_ai:invalid_tool_input/,
  );
  await db.query(
    'UPDATE nodia_ai_execution_grants SET revoked_at=now() WHERE run_id=$1',
    [claim.run.id],
  );
  await assert.rejects(
    () => gateway.execute(claim, context, { callId, name, arguments: args }),
    /nodia_ai:catalog_changed/,
  );
  const [{ count }] = await db.query(
    'SELECT count(*)::integer AS count FROM nodia_ai_tool_calls WHERE run_id=$1',
    [claim.run.id],
  );
  assert.equal(count, calls.length);
  console.log(
    JSON.stringify({
      test: 'gtc_01_sdk_to_compiled_gateway',
      status: 'passed',
      scope: 'sdk_with_loopback_provider_and_disposable_gateway',
      run_id: claim.run.id,
      catalog_sha256: catalogHash,
      callback_sha256: calls.map((call) => digest(call.callId)),
      completed_receipts: receipts.length,
      invalid_input_rejected: true,
      revoked_grant_replay_blocked: true,
      loopback_posts: proof.local_posts,
      sdk_stop_reason: proof.sdk_stop_reason,
      child_closed: proof.child_closed,
    }),
  );
}
