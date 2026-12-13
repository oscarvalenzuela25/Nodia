import { isAxiosError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../config/api";
import { apiPath } from "../../../config/apiPath";
import { getServerErrorCode } from "../../../config/axiosInstance";
import { cvDraftKindSchema, cvPdfTemplateSchema as template, cvSavedAnalysisSchema } from "./generationSchema";
import { cvVersionNameSchema, normalizeCvVersionName } from "./versionNames";

const root = apiPath("/nodia-cv");
const language = z.enum(["es", "en"]);
const maxPdfBytes = 256 * 1024;
const pdfDetails = z.object({
  format: z.literal("a4"),
  renderer: z.string().min(1).max(120),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  page_count: z.int().min(1).max(12),
  extracted_text: z.string().min(1).max(64 * 1024).refine((text) => !!text.trim()),
  missing_contact: z.boolean(),
});

const artifactSchema = pdfDetails.extend({
  id: z.uuidv4(),
  generation_id: z.uuidv4(),
  revision: z.int().positive(),
  template,
  language,
  expires_at: z.iso.datetime(),
});
const versionSummarySchema = z.object({
  id: z.uuidv4(),
  kind: cvDraftKindSchema.optional(),
  version_number: z.int().positive(),
  profile_name: z.string().min(1).max(240),
  name: cvVersionNameSchema.nullish(),
  vacancy_title: z.string().nullable(),
  vacancy_company: z.string().nullable(),
  language,
  template,
  created_at: z.iso.datetime(),
  available_languages: z.array(language).min(1).max(2).optional(),
  content_revision: z.int().positive().optional(),
  synced_at: z.iso.datetime().nullish(),
  published_at: z.iso.datetime().nullish(),
  public_slug: z.uuidv4().nullish(),
}).refine(version => version.kind !== "profile" || (version.vacancy_title === null && version.vacancy_company === null));
const versionDetailSchema = versionSummarySchema.safeExtend({
  ...pdfDetails.shape,
  analysis: cvSavedAnalysisSchema.nullish().transform((analysis) => analysis ?? null),
}).refine(version => version.kind !== "profile" || version.analysis === null);
const savedVersionSchema = versionDetailSchema.safeExtend({
  alternate_sha256: pdfDetails.shape.sha256.optional(),
});
const pageSchema = z.object({
  items: z.array(versionSummarySchema).max(10),
  page: z.int().positive(),
  limit: z.literal(10),
  total: z.int().nonnegative(),
});
const nextNumberSchema = z.object({ version_number: z.int().positive() });
const previewSchema = pdfDetails.extend({
  template,
  language,
  pdf_base64: z.base64().max(4 * Math.ceil(maxPdfBytes / 3)),
});

export type CvPdfTemplate = z.infer<typeof template>;
export type CvPdfDescription = z.infer<typeof pdfDetails>;
export type CvPdfArtifact = z.infer<typeof artifactSchema>;
export type CvVersionSummary = z.infer<typeof versionSummarySchema>;
export type CvVersionDetail = z.infer<typeof versionDetailSchema>;
export type CvVersionLanguage = z.infer<typeof language>;
export type CvVerifiedBytes = { buffer: ArrayBuffer; sha256: string };
export const cvVersionsPageSize = 10;

export function cvVersionLanguages(version: Pick<CvVersionSummary, "language" | "available_languages">): CvVersionLanguage[] {
  return version.available_languages ?? [version.language];
}

type ReadContext = { version: number; signal?: AbortSignal };
const auth = ({ version, signal }: ReadContext) => ({ expectedAuthSessionVersion: version, signal });

export class CvPdfIntegrityError extends Error {
  constructor() {
    super("Unverified Nodia CV PDF");
    this.name = "CvPdfIntegrityError";
  }
}

export async function verifyCvPdfBytes(
  data: unknown,
  declaredType: unknown,
  declaredHash: unknown,
  expectedHash: string,
): Promise<CvVerifiedBytes> {
  if (
    !(data instanceof ArrayBuffer) || data.byteLength < 5 || data.byteLength > maxPdfBytes ||
    typeof declaredType !== "string" || declaredType.split(";")[0]?.trim().toLowerCase() !== "application/pdf" ||
    declaredHash !== expectedHash || !globalThis.crypto?.subtle ||
    new TextDecoder().decode(new Uint8Array(data, 0, 5)) !== "%PDF-"
  ) throw new CvPdfIntegrityError();
  const digest = await crypto.subtle.digest("SHA-256", data);
  const sha256 = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (sha256 !== expectedHash) throw new CvPdfIntegrityError();
  return { buffer: data, sha256 };
}

export async function prepareCvPdf(
  generationId: string,
  input: { revision: number; template: CvPdfTemplate; language: CvPdfArtifact["language"] },
  context: ReadContext,
) {
  const { revision, template, language } = input;
  const response = await mainInstance.post<unknown>(
    `${root}/drafts/${generationId}/pdf`, { revision, template }, auth(context),
  );
  const pdf = artifactSchema.parse(response.data);
  if (pdf.generation_id !== generationId || pdf.revision !== revision || pdf.template !== template || pdf.language !== language)
    throw new CvPdfIntegrityError();
  return pdf;
}

async function fetchPdf(path: string, expected: string, context: ReadContext, selectedLanguage?: CvVersionLanguage) {
  const response = await mainInstance.get<unknown>(path, {
    ...auth(context), responseType: "arraybuffer",
    ...(selectedLanguage === undefined ? {} : { params: { language: selectedLanguage } }),
  });
  return verifyCvPdfBytes(response.data, response.headers["content-type"], response.headers["x-content-sha256"], expected);
}

export const fetchCvDraftPdf = (artifact: CvPdfArtifact, context: ReadContext) =>
  fetchPdf(`${root}/drafts/${artifact.generation_id}/pdf/${artifact.id}`, artifact.sha256, context);

export const fetchCvVersionPdf = (version: Pick<CvVersionDetail, "id" | "sha256"> & { language?: CvVersionLanguage }, context: ReadContext) =>
  fetchPdf(`${root}/versions/${version.id}/pdf`, version.sha256, context, version.language);

export async function nextCvVersionNumber(context: ReadContext): Promise<number> {
  const response = await mainInstance.get<unknown>(`${root}/versions/next-number`, auth(context));
  return nextNumberSchema.parse(response.data).version_number;
}

function artifactIdentity(artifact: CvPdfArtifact) {
  return {
    generation_id: artifact.generation_id,
    revision: artifact.revision,
    artifact_id: artifact.id,
    sha256: artifact.sha256,
  };
}

export async function saveCvVersion(artifact: CvPdfArtifact, requestKey: string, context: ReadContext, name?: string, alternate?: CvPdfArtifact) {
  const result = await mainInstance.post<unknown>(`${root}/versions`, {
    request_key: requestKey, ...artifactIdentity(artifact),
    ...(name === undefined ? {} : { name }),
    ...(alternate === undefined ? {} : { alternate: artifactIdentity(alternate) }),
  }, auth(context));
  const version = savedVersionSchema.parse(result.data);
  const languages = cvVersionLanguages(version);
  const alternateMatches = alternate === undefined
    ? languages.length === 1 && version.alternate_sha256 === undefined
    : languages.length === 2 && alternate.language !== artifact.language &&
      languages.includes(alternate.language) && version.alternate_sha256 === alternate.sha256;
  if (
    version.sha256 !== artifact.sha256 || version.template !== artifact.template || version.language !== artifact.language ||
    version.format !== artifact.format || version.renderer !== artifact.renderer || version.page_count !== artifact.page_count ||
    version.extracted_text !== artifact.extracted_text || version.missing_contact !== artifact.missing_contact ||
    !languages.includes(artifact.language) || !alternateMatches
  ) throw new CvPdfIntegrityError();
  return version;
}

export function cvVersionErrorCode(error: unknown): string | undefined {
  if (!isAxiosError(error)) return;
  const code: unknown = getServerErrorCode(error) ?? error.response?.data?.message;
  return typeof code === "string" ? code : undefined;
}

export async function renameCvVersion(id: string, name: string, context: ReadContext): Promise<CvVersionSummary> {
  const response = await mainInstance.patch<unknown>(`${root}/versions/${id}`, { name }, auth(context));
  const version = versionSummarySchema.parse(response.data);
  if (version.id !== id || version.name !== normalizeCvVersionName(name)) throw new CvPdfIntegrityError();
  return version;
}

export async function readCvVersionPreview(
  version: Pick<CvVersionDetail, "id" | "language">,
  selectedTemplate: CvPdfTemplate,
  context: ReadContext,
): Promise<{ description: CvPdfDescription; bytes: CvVerifiedBytes }> {
  const response = await mainInstance.get<unknown>(`${root}/versions/${version.id}/preview`, {
    ...auth(context), params: { template: selectedTemplate, language: version.language },
  });
  const { pdf_base64, template: actualTemplate, language: actualLanguage, ...description } = previewSchema.parse(response.data);
  if (actualTemplate !== selectedTemplate || actualLanguage !== version.language) throw new CvPdfIntegrityError();
  const buffer = Uint8Array.from(atob(pdf_base64), character => character.charCodeAt(0)).buffer;
  const bytes = await verifyCvPdfBytes(buffer, "application/pdf", description.sha256, description.sha256);
  return { description, bytes };
}

export async function listCvVersions(page: number, context: ReadContext) {
  const response = await mainInstance.get<unknown>(`${root}/versions`, {
    ...auth(context), params: { page, limit: cvVersionsPageSize },
  });
  const result = pageSchema.parse(response.data);
  if (result.page !== page || new Set(result.items.map(({ id }) => id)).size !== result.items.length)
    throw new Error("Unexpected Nodia CV versions page");
  return result;
}

export async function readCvVersion(id: string, context: ReadContext, selectedLanguage?: CvVersionLanguage) {
  const response = await mainInstance.get<unknown>(`${root}/versions/${id}`, {
    ...auth(context), params: { language: selectedLanguage },
  });
  const result = versionDetailSchema.parse(response.data);
  if (result.id !== id || (selectedLanguage !== undefined && result.language !== selectedLanguage)) throw new CvPdfIntegrityError();
  return result;
}

export async function duplicateCvVersion(id: string, requestKey: string, context: ReadContext) {
  const { data } = await mainInstance.post<unknown>(`${root}/versions/${id}/duplicate`, { request_key: requestKey }, auth(context));
  const result = versionDetailSchema.parse(data);
  if (result.id === id || result.published_at) throw new CvPdfIntegrityError();
  return result;
}

export async function syncCvVersion(version: CvVersionDetail, context: ReadContext) {
  const { data } = await mainInstance.post<unknown>(`${root}/versions/${version.id}/sync`, {
    content_revision: version.content_revision ?? 1,
  }, auth(context));
  return readMutationResult(version.id, data);
}

export async function setCvVersionPublication(version: CvVersionDetail, published: boolean, context: ReadContext) {
  const { data } = await mainInstance.patch<unknown>(`${root}/versions/${version.id}/publication`, {
    published, content_revision: version.content_revision ?? 1,
  }, auth(context));
  return readMutationResult(version.id, data);
}

export async function readCvVersionContent(id: string, selectedLanguage: CvVersionLanguage, context: ReadContext) {
  const { data } = await mainInstance.get<unknown>(`${root}/versions/${id}/content`, {
    ...auth(context), params: { language: selectedLanguage },
  });
  const result = z.object({ language, markdown: z.string() }).parse(data);
  if (result.language !== selectedLanguage) throw new CvPdfIntegrityError();
  return result.markdown;
}

export async function saveCvVersionContent(version: CvVersionDetail, selectedLanguage: CvVersionLanguage, markdown: string, context: ReadContext) {
  const { data } = await mainInstance.patch<unknown>(`${root}/versions/${version.id}/content`, {
    language: selectedLanguage, content_revision: version.content_revision ?? 1, markdown,
  }, auth(context));
  return readMutationResult(version.id, data);
}

export async function replaceCvVersion(version: CvVersionDetail, artifact: CvPdfArtifact, requestKey: string, context: ReadContext) {
  const { data } = await mainInstance.post<unknown>(`${root}/versions/${version.id}/replace`, {
    ...artifactIdentity(artifact), request_key: requestKey, content_revision: version.content_revision ?? 1,
  }, auth(context));
  return readMutationResult(version.id, data);
}

function readMutationResult(id: string, data: unknown) {
  const version = versionDetailSchema.parse(data);
  if (version.id !== id) throw new CvPdfIntegrityError();
  return version;
}

export async function deleteCvVersion(id: string, context: ReadContext) {
  await mainInstance.delete(`${root}/versions/${id}`, auth(context));
}
