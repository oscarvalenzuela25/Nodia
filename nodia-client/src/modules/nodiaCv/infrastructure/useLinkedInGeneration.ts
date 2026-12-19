import { useCallback } from "react";
import { isAxiosError } from "axios";
import { readLinkedInGeneration, startLinkedInGeneration } from "./linkedinGeneration";
import {
  linkedInReceiptMatches, type LinkedInGenerationInput, type LinkedInGenerationReceipt, type LinkedInGenerationTarget,
} from "./linkedinGenerationSchema";
import type { CvContentLanguage } from "./profileSchema";
import { linkedInOperationErrorMessage, useLinkedInOperation } from "./useLinkedInOperation";

const generationProtocol = {
  storagePrefix: "linkedin",
  messages: "linkedin_ai",
  read: readLinkedInGeneration,
  start: startLinkedInGeneration,
  matches: linkedInReceiptMatches,
  readyMessage: "linkedin_ai.generated",
} as const;

export function linkedInGenerationErrorMessage(error: Parameters<typeof linkedInOperationErrorMessage>[0]) {
  return linkedInOperationErrorMessage(error, "linkedin_ai");
}

export function useLinkedInGeneration(profileId: string, target: LinkedInGenerationTarget, locale: CvContentLanguage) {
  const accepts = useCallback((receipt: LinkedInGenerationReceipt) =>
    receipt.target === target && receipt.language === locale, [locale, target]);
  const { start, activity, ...operation } = useLinkedInOperation(profileId, true, generationProtocol, accepts);
  const generate = (intent: LinkedInGenerationInput, refreshPrompt: () => void) => start(intent, error => {
    if (isAxiosError(error) && error.response?.data?.message === "nodiaCv:linkedin_prompt_changed") refreshPrompt();
  });
  return { ...operation, activity: activity === "working" ? "generating" as const : activity, generate };
}
