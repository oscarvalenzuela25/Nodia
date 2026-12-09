import type { TFunction } from "i18next";
import type { CvVersionSummary } from "../../infrastructure/pdfVersions";
import { cvVersionDefaultName } from "../../infrastructure/versionNames";

export function cvVersionLabel(version: CvVersionSummary, t: TFunction) {
  const title = version.kind === "profile" ? t("generation_mode_general") : version.vacancy_title || version.profile_name;
  return version.name ?? cvVersionDefaultName(version.version_number, title, t);
}
