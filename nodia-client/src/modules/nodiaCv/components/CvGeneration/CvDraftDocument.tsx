import { Fragment } from "react";
import { Box, Paper } from "@mui/material";
import { useTranslation } from "react-i18next";
import { cvDefaultPdfTemplate, type CvRequirement } from "../../infrastructure/generationSchema";
import type { CvPdfTemplate } from "../../infrastructure/pdfVersions";
import { cvIncludedContactLinks } from "../../infrastructure/profileLocales";
import type { CvGenerationView } from "../../infrastructure/useCvGenerationWorkflow";
import type { CvPreviewPart, CvPreviewPresentation } from "./previewPresentation";
import { cvDraftDocumentStyle, cvEvidenceHighlight } from "./styles";

type Props = {
  view: CvGenerationView;
  presentation: CvPreviewPresentation;
  activeRequirement: CvRequirement | null;
  template?: CvPdfTemplate;
};

function TextParts({ parts, highlighted, requirement }: {
  parts: CvPreviewPart[];
  highlighted: ReadonlySet<string>;
  requirement?: string;
}) {
  return parts.map(({ id, before, text, factIds, requirementIds, emphasis }) => (
    <Fragment key={id}>
      {before}
      <Box component={emphasis ? "strong" : "span"}
        data-cv-evidence-highlighted={factIds.some((factId) => highlighted.has(factId)) ||
          (requirement !== undefined && requirementIds?.includes(requirement)) || undefined}
        sx={cvEvidenceHighlight}>
        {text}
      </Box>
    </Fragment>
  ));
}

export default function CvDraftDocument({ view, presentation, activeRequirement, template = cvDefaultPdfTemplate }: Props) {
  const { receipt, profile } = view;
  const { t } = useTranslation("nodiaCv", { lng: receipt.language });
  const highlightedFacts = new Set(activeRequirement?.evidenceIds);
  const highlightedRequirementId = activeRequirement?.id;
  const requirementHighlight = (ids: readonly string[]) =>
    (highlightedRequirementId !== undefined && ids.includes(highlightedRequirementId)) || undefined;
  const { location, email, phone } = profile.contact;
  const contact = [location, email, phone].filter(Boolean);
  const links = cvIncludedContactLinks(profile.contact);
  const workReferences = receipt.kind === "profile"
    ? (profile.work_references ?? []).filter(reference => reference.include_in_general_cv)
    : [];

  return (
    <Paper component="article" lang={receipt.language} variant="outlined" data-cv-template={template}
      sx={cvDraftDocumentStyle(template)}>
      <Box component="header" className="CvDraftDocument-header">
        <Box component="h3" className="CvDraftDocument-name">{profile.full_name}</Box>
        {presentation.titles.length > 0 && (
          <Box component="p" className="CvDraftDocument-titles">
            <TextParts parts={presentation.titles} highlighted={highlightedFacts} />
          </Box>
        )}
        {contact.length > 0 && (
          <Box component="p" className="CvDraftDocument-contact">{contact.join(" · ")}</Box>
        )}
        {links.length > 0 && (
          <Box component="p" className="CvDraftDocument-contact">{links.join(" · ")}</Box>
        )}
      </Box>
      {presentation.bySection.map(({ section, groups }) => section === "technical-skills" ? (
        <Box component="section" key={section}>
          <Box component="h4" className="CvDraftDocument-sectionTitle">{t("document_technical_skills")}</Box>
          <Box component="p">
            {presentation.technologies.map(({ key, name, factIds, requirementIds }, index) => (
              <Fragment key={key}>
                {index > 0 && ", "}
                <Box component="span" sx={cvEvidenceHighlight} data-cv-evidence-highlighted={
                  factIds.some((factId) => highlightedFacts.has(factId)) || requirementHighlight(requirementIds)
                }>
                  {name}
                </Box>
              </Fragment>
            ))}
          </Box>
        </Box>
      ) : (
        <Box component="section" key={section}>
          <Box component="h4" className="CvDraftDocument-sectionTitle">{t("document_sections." + section)}</Box>
          {groups.map(({ id, heading, period, details }) => (
            <Box key={id} className="CvDraftDocument-entry">
              {(heading || period) && (
                <Box className="CvDraftDocument-entryHeader">
                  {heading && (
                    <Box component="h5">
                      <TextParts parts={heading.parts} highlighted={highlightedFacts} />
                    </Box>
                  )}
                  {period && (
                    <Box component="p" className="CvDraftDocument-period" sx={cvEvidenceHighlight}
                      data-cv-evidence-highlighted={period.factIds.some((factId) => highlightedFacts.has(factId)) || undefined}>
                      {period.text}
                    </Box>
                  )}
                </Box>
              )}
              {details.map((detail) => detail.kind === "text" ? (
                <Box component="p" key={detail.line.id} className="CvDraftDocument-detail">
                  {detail.line.prefix}
                  <TextParts parts={detail.line.parts} highlighted={highlightedFacts} requirement={highlightedRequirementId} />
                </Box>
              ) : (
                <Box component="ul" key={detail.id} className="CvDraftDocument-bullets">
                  {detail.lines.map((line) => (
                    <Box component="li" key={line.id} className="CvDraftDocument-detail">
                      <TextParts parts={line.parts} highlighted={highlightedFacts} />
                    </Box>
                  ))}
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      ))}
      {presentation.confirmed.length > 0 && (
        <Box component="section">
          <Box component="h4" className="CvDraftDocument-sectionTitle">{t("document_confirmed_evidence")}</Box>
          {presentation.confirmed.map(({ key, source, detail, requirementIds }) => (
            <Box key={key} className="CvDraftDocument-entry"
              data-cv-evidence-highlighted={requirementHighlight(requirementIds)} sx={cvEvidenceHighlight}>
              <Box component="h5">{source}</Box>
              <Box component="p" className="CvDraftDocument-detail">{detail}</Box>
            </Box>
          ))}
        </Box>
      )}
      {workReferences.length > 0 && (
        <Box component="section">
          <Box component="h4" className="CvDraftDocument-sectionTitle">{t("sections.work_references")}</Box>
          {workReferences.map(({ id, full_name, relationship, phone }) => (
            <Box key={id} className="CvDraftDocument-entry">
              <Box component="h5">{full_name}</Box>
              <Box component="p">{relationship ? `${relationship} · ${phone}` : phone}</Box>
            </Box>
          ))}
        </Box>
      )}
    </Paper>
  );
}
