import type { NodiaAiToolResultRef } from "../../infrastructure/types";

export type ReportDisclosure = { sources: Record<string, boolean>; compare: boolean };

export type ReportObservationProps = {
  resultRef: NodiaAiToolResultRef;
  disclosure?: ReportDisclosure;
  onDisclosureChange?: (value: ReportDisclosure) => void;
};
