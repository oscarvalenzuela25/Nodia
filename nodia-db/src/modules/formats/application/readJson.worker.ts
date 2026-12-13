import { parseImportedJson } from "./readJson";

self.onmessage = ({ data }: MessageEvent<{ text: string; name: string }>) => {
  self.postMessage(parseImportedJson(data.text, data.name));
};
