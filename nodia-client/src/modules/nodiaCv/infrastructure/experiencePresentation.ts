import type { TFunction } from "i18next";
import type { CvDraftFact } from "./generationSchema";

const anchorFields = new Set(["company", "position", "start_month", "end_month", "status"]);

export type CvDocumentPeriod = { text: string; factIds: string[] };

function monthForDocument(fact: CvDraftFact) {
  return fact.text.replace(/^(\d{4})-(0[1-9]|1[0-2])$/, "$2/$1");
}

export function cvDocumentMonthPeriod(
  start: CvDraftFact | undefined,
  end: CvDraftFact | undefined,
  t: TFunction<"nodiaCv">,
  status?: CvDraftFact,
): CvDocumentPeriod | undefined {
  if (start && end) {
    return { text: monthForDocument(start) + " - " + monthForDocument(end), factIds: [start.id, end.id] };
  }
  if (start && status?.text === "current") {
    return {
      text: t("document_experience.current_period", { start: monthForDocument(start) }),
      factIds: [start.id, status.id],
    };
  }

  const labels: string[] = [];
  const factIds: string[] = [];
  if (start) {
    labels.push(t("document_experience.start", { date: monthForDocument(start) }));
    factIds.push(start.id);
  }
  if (end) {
    labels.push(t("document_experience.end", { date: monthForDocument(end) }));
    factIds.push(end.id);
  }
  if (!end && (status?.text === "current" || status?.text === "finished")) {
    labels.push(t(status.text === "current" ? "document_experience.current_status" : "document_experience.finished_status"));
    factIds.push(status.id);
  }
  return labels.length ? { text: labels.join(" · "), factIds } : undefined;
}

export function cvExperiencePresentation(facts: CvDraftFact[], t: TFunction<"nodiaCv">) {
  const byField = new Map(facts.map((fact) => [fact.field, fact]));
  return {
    heading: [byField.get("position"), byField.get("company")].filter((fact) => fact !== undefined),
    period: cvDocumentMonthPeriod(byField.get("start_month"), byField.get("end_month"), t, byField.get("status")),
    lines: facts.filter((fact) => !anchorFields.has(fact.field)),
  };
}
