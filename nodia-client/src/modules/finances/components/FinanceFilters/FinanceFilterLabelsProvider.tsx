import { useMemo, useState } from "react";
import type { PropsWithChildren } from "react";
import { FinanceFilterLabelsContext } from "./FinanceFilterLabelsContext";
import type { FinanceFilterLabels } from "./FinanceFilterLabelsContext";

export default function FinanceFilterLabelsProvider({ children }: PropsWithChildren) {
  const [labels, setLabels] = useState<FinanceFilterLabels>({});
  const value = useMemo(() => ({ labels, setLabels }), [labels]);
  return <FinanceFilterLabelsContext.Provider value={value}>{children}</FinanceFilterLabelsContext.Provider>;
}
