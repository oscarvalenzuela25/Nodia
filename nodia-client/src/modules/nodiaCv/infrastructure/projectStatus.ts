import en from "../../../translate/en/nodiaCv.json";
import es from "../../../translate/es/nodiaCv.json";
import type { CvContentLanguage } from "./profileSchema";

export const projectStatuses = ["in_progress", "finished"] as const;
export type ProjectStatus = (typeof projectStatuses)[number];

const labels = { en: en.project_status, es: es.project_status };

export function projectStatusLabel(status: ProjectStatus, language: CvContentLanguage): string {
  return labels[language][status];
}

export function getProjectStatus(value: string | undefined, hasEndMonth: boolean): ProjectStatus | undefined {
  const normalized = value?.trim().toLowerCase();
  const status = normalized === "project in progress" ? "in_progress" : projectStatuses.find(candidate =>
    Object.values(labels).some(locale => locale[candidate].toLowerCase() === normalized));
  // Keep contradictory historical records editable until the user chooses a status.
  return status === "in_progress" && hasEndMonth ? undefined : status;
}
