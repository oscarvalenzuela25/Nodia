import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { z } from "zod";
import { mainInstance } from "../../../config/api";
import { apiPath } from "../../../config/apiPath";
import { cvPdfTemplateSchema } from "./generationSchema";
import { verifyCvPdfBytes, type CvPdfTemplate } from "./pdfVersions";

const language = z.enum(["es", "en"]);
const blockSchema = z.object({
  kind: z.enum(["title", "subtitle", "contact", "section", "group", "body"]),
  text: z.string().min(1).max(24_000),
  url: z.string().max(2_048).optional(),
  bullet: z.boolean().optional(),
  startsEntry: z.boolean().optional(),
  trailingDate: z.boolean().optional(),
});
export const publicCvSchema = z.object({
  language,
  available_languages: z.array(language).min(1).max(2),
  template: cvPdfTemplateSchema,
  whatsapp_phone: z.string().regex(/^\+[1-9]\d{1,14}$/).optional(),
  document: z.object({
    language,
    blocks: z.array(blockSchema).min(1).max(384),
    missing_contact: z.boolean(),
  }),
  // Exported Markdown is derived from the bounded document and includes
  // link destinations and escapes that do not count toward PDF text capacity.
  markdown: z.string().min(1),
}).refine(cv =>
  cv.document.language === cv.language &&
  cv.available_languages.includes(cv.language) &&
  new Set(cv.available_languages).size === cv.available_languages.length &&
  cv.document.blocks[0]?.kind === "title",
);

export type PublicCvLanguage = z.infer<typeof language>;
export type PublicCvBlock = z.infer<typeof blockSchema>;
export type PublicCvContent = z.infer<typeof publicCvSchema>;
export type PublicCvFormat = "pdf" | "md" | "txt";

export const publicCvQueryPrefix = ["nodiaCvPublic"] as const;
const requestConfig = {
  skipAuth: true,
  withCredentials: false,
  adapter: "fetch",
  headers: { "Content-Type": false },
};
const root = apiPath("/nodia-cv/public");

export function defaultPublicCvLanguage(value: string | null): PublicCvLanguage | undefined {
  return language.safeParse(value).data;
}

export function isPublicCvUnavailable(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 404;
}

async function loadPublicCv(token: string, locale: PublicCvLanguage | undefined, signal?: AbortSignal) {
  const { data } = await mainInstance.get<unknown>(`${root}/${encodeURIComponent(token)}`, {
    ...requestConfig,
    signal,
    params: { language: locale },
  });
  const document = publicCvSchema.parse(data);
  if (locale && document.language !== locale) throw new Error("Unexpected public CV language");
  return document;
}

export function usePublicCv(token: string, locale: PublicCvLanguage | undefined) {
  return useQuery({
    queryKey: [...publicCvQueryPrefix, token, locale],
    queryFn: async ({ signal }) => {
      try {
        return await loadPublicCv(token, locale, signal);
      } catch (error) {
        // A shared link can outlive a language variant. Use the published
        // primary language if the requested one has been removed.
        if (!locale || !isPublicCvUnavailable(error)) throw error;
        return loadPublicCv(token, undefined, signal);
      }
    },
    placeholderData: keepPreviousData,
    meta: { errorNotification: "handled-locally" },
    networkMode: "always",
    refetchOnWindowFocus: true,
    gcTime: 0,
  });
}

export function publicCvHref(value: string | undefined): string | undefined {
  if (!value || !/^https?:\/\//i.test(value)) return undefined;
  try {
    const url = new URL(value);
    return url.username || url.password ? undefined : url.href;
  } catch {
    return undefined;
  }
}

export type PublicCvSection = { heading?: string; entries: PublicCvBlock[][] };

export function publicCvPresentation(blocks: PublicCvBlock[]) {
  const subtitle: PublicCvBlock[] = [];
  const contact: PublicCvBlock[] = [];
  const sections: PublicCvSection[] = [];
  let section: PublicCvSection | undefined;
  let entry: PublicCvBlock[] | undefined;

  for (const block of blocks.slice(1)) {
    if (!section && block.kind === "subtitle") {
      subtitle.push(block);
      continue;
    }
    if (!section && block.kind === "contact") {
      contact.push(block);
      continue;
    }
    if (block.kind === "section" || !section) {
      section = { entries: [], heading: block.kind === "section" ? block.text : undefined };
      sections.push(section);
      entry = undefined;
      if (block.kind === "section") continue;
    }
    if (!entry || block.startsEntry) {
      entry = [];
      section.entries.push(entry);
    }
    entry.push(block);
  }

  return { title: blocks[0]?.text ?? "", subtitle, contact, sections };
}

export function publicCvText(blocks: PublicCvBlock[]) {
  return blocks.map(({ kind, text, bullet, url }, index) => {
    const prefix = kind === "section" && index ? "\n" : bullet ? "• " : "";
    const href = publicCvHref(url);
    return prefix + text + (href && text !== url ? ` (${href})` : "");
  }).join("\n") + "\n";
}

export function publicCvFilename(
  title: string,
  locale: PublicCvLanguage,
  template: CvPdfTemplate,
  format: PublicCvFormat,
) {
  const name = title.normalize("NFKC").replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 90);
  return ["cv", name, locale, format === "pdf" ? template : ""].filter(Boolean).join("-") + "." + format;
}

export async function downloadPublicCv(
  token: string,
  locale: PublicCvLanguage,
  template: CvPdfTemplate,
  format: PublicCvFormat,
  title: string,
) {
  const filename = publicCvFilename(title, locale, template, format);
  if (format !== "pdf") {
    const current = await loadPublicCv(token, locale);
    const text = format === "md" ? current.markdown : publicCvText(current.document.blocks);
    const type = format === "md" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8";
    return { filename, blob: new Blob([text], { type }) };
  }

  const { data, headers } = await mainInstance.get<ArrayBuffer>(`${root}/${encodeURIComponent(token)}/pdf`, {
    ...requestConfig,
    params: { language: locale, template },
    responseType: "arraybuffer",
    headers: { ...requestConfig.headers, Accept: "application/pdf" },
  });
  const sha = typeof headers["x-content-sha256"] === "string" ? headers["x-content-sha256"] : "";
  const { buffer } = await verifyCvPdfBytes(data, headers["content-type"], sha, sha);
  return { filename, blob: new Blob([buffer], { type: "application/pdf" }) };
}

export function savePublicCvFile({ filename, blob }: { filename: string; blob: Blob }) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
