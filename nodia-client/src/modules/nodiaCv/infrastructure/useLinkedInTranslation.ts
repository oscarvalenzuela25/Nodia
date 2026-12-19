import { readLinkedInTranslation, startLinkedInTranslation } from "./linkedinTranslation";
import { linkedInTranslationReceiptMatches } from "./linkedinTranslationSchema";
import { linkedInOperationErrorMessage, useLinkedInOperation } from "./useLinkedInOperation";

const translationProtocol = {
  storagePrefix: "linkedin-translation",
  messages: "linkedin_translation",
  read: readLinkedInTranslation,
  start: startLinkedInTranslation,
  matches: linkedInTranslationReceiptMatches,
  retainReadyPointer: true,
} as const;

const acceptsResult = () => true;

export function linkedInTranslationErrorMessage(error: Parameters<typeof linkedInOperationErrorMessage>[0]) {
  return linkedInOperationErrorMessage(error, "linkedin_translation");
}

export function useLinkedInTranslation(profileId: string, enabled: boolean) {
  const { start, activity, ...operation } = useLinkedInOperation(profileId, enabled, translationProtocol, acceptsResult);
  return { ...operation, activity: activity === "working" ? "translating" as const : activity, translate: start };
}
