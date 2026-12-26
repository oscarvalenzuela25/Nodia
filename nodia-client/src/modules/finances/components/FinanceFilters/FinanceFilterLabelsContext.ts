import { createContext } from "react";
import type { Dispatch, SetStateAction } from "react";

export type FinanceFilterLabels = Record<string, string>;

export const FinanceFilterLabelsContext = createContext<{
  labels: FinanceFilterLabels;
  setLabels: Dispatch<SetStateAction<FinanceFilterLabels>>;
} | null>(null);
