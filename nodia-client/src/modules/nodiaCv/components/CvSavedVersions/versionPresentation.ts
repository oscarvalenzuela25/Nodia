import type { TFunction } from "i18next";
import { generatePath } from "react-router";
import { PUBLIC_CV_ROUTE } from "../../constants/routes";
import type { CvVersionSummary } from "../../infrastructure/pdfVersions";
import { cvVersionDefaultName } from "../../infrastructure/versionNames";

export type VersionReturnTarget = { id: string; page: number };

export const versionOpenId = (id: string) => `cv-version-open-${id}`;

export function cvVersionLabel(version: CvVersionSummary, t: TFunction) {
  const title = version.kind === "profile" ? t("generation_mode_general") : version.vacancy_title || version.profile_name;
  return version.name ?? cvVersionDefaultName(version.version_number, title, t);
}

export function cvPublishedVersionPath(
  version: Pick<CvVersionSummary, "language" | "published_at" | "public_slug">,
  language = version.language,
) {
  if (!version.published_at || !version.public_slug) return undefined;
  return `${generatePath(PUBLIC_CV_ROUTE, { token: version.public_slug })}?default-language=${language}`;
}
