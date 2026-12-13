"""JSON limits and framing shared by the native runtime."""

import json


MAX_BYTES = 65536
# Private transport envelope limits. Ordinary RPC and callback limits apply separately.
# The AI-31 catalog contains 67 product reads and seven technical tools.
MAX_CATALOG_TOOLS = 74
MAX_CATALOG_BYTES = 131072
MAX_CONTROLLED_CONTEXT_BYTES = 262144
MAX_RPC_ID_UTF8_BYTES = 512
MAX_JSON_DEPTH = 16


def pairs(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError("Duplicate JSON key")
        result[key] = value
    return result


def _bounded_json(raw, max_bytes, max_depth):
    if len(raw) > max_bytes:
        raise ValueError("Message budget")
    value = json.loads(raw, object_pairs_hook=pairs,
        parse_constant=lambda _: (_ for _ in ()).throw(ValueError("Non-finite JSON")))
    pending = [(value, 0)]
    while pending:
        item, depth = pending.pop()
        if depth > max_depth:
            raise ValueError("JSON depth")
        if isinstance(item, (dict, list)):
            if len(item) > 128:
                raise ValueError("JSON collection")
            pending.extend((child, depth+1) for child in (item.values() if isinstance(item, dict) else item))
    return value


def bounded_json(raw, max_bytes=MAX_BYTES):
    return _bounded_json(raw, max_bytes, MAX_JSON_DEPTH)


def rpc_result(identity, value):
    return {"jsonrpc": "2.0", "id": identity, "result": value}


def wire_reply_bytes(reply):
    return json.dumps(reply, ensure_ascii=False).encode("utf-8") + b"\n"
