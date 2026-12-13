import { readReferenceViewerConnect, readReferenceViewerMessage, referenceProtocol } from "../../../shared/ecommerce/reference-channel";
import type { ReferenceMode, ReferenceView } from "../../../shared/ecommerce/reference-channel";
import { connectStorefrontViewer } from "./demoViewer";

export function connectReferenceStorefront(
  view: Window, clientOrigin: string, mode: ReferenceMode, show: (snapshot: ReferenceView | null) => void,
) {
  return connectStorefrontViewer<ReferenceView>(view, clientOrigin, {
    ready: nonce => ({ type: "nodia:ecommerce-reference:ready", protocol: referenceProtocol, nonce, mode }),
    accepts: (value, nonce) => {
      const message = readReferenceViewerConnect(value);
      return message?.nonce === nonce && message.mode === mode;
    },
    read: value => {
      const message = readReferenceViewerMessage(value);
      return message?.type === "view" && message.view.mode !== mode ? null : message;
    },
  }, show);
}
