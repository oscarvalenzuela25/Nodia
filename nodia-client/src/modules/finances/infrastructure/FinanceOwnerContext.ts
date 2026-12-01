import { createContext, useContext, useEffect, useState } from "react";
export const FinanceOwnerContext = createContext<{
  ownerId?: string;
  lock?: () => () => void;
  demo?: typeof import("./demoFinance");
}>({});
export function useFinanceScopeLock(locked: boolean) {
  const { lock } = useContext(FinanceOwnerContext);
  useEffect(() => (locked ? lock?.() : undefined), [locked, lock]);
}

export function useFinanceEditRevision(record?: { updated_at?: string }) {
  const { demo } = useContext(FinanceOwnerContext);
  const [revision] = useState(record?.updated_at);
  return demo ? revision : undefined;
}
