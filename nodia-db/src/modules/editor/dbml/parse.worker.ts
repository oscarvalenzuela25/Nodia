import { parseDbml } from "./parseDbml";
import { dbmlStart, type DbmlParseResult } from "./types";

const endpoint = self as unknown as {
  onmessage: (event: MessageEvent<string>) => void;
  postMessage: (result: DbmlParseResult) => void;
};

endpoint.onmessage = (event) => {
  try {
    endpoint.postMessage(parseDbml(event.data));
  } catch {
    endpoint.postMessage({ ok: false, problems: [{ ...dbmlStart, code: "worker" }] });
  }
};
