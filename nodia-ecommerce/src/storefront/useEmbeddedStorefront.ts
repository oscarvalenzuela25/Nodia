import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const isEmbedded = () => window.parent !== window;
const isEmbeddedOnServer = () => false;

export function useEmbeddedStorefront() {
  return useSyncExternalStore(subscribe, isEmbedded, isEmbeddedOnServer);
}
