import { Typography, type SxProps, type Theme } from "@mui/material";
import { useId, type ReactNode } from "react";
import { Section, SectionHeading } from "./styles";

interface DialogSectionProps {
  title?: string;
  description?: string;
  children: ReactNode;
  sx?: SxProps<Theme>;
}

export default function DialogSection({ title, description, children, sx }: DialogSectionProps) {
  const headingId = useId();

  return (
    <Section as={title ? "section" : "div"} aria-labelledby={title ? headingId : undefined} sx={sx}>
      {(title || description) && (
        <SectionHeading>
          {title && <Typography id={headingId} component="h3" variant="subtitle2">{title}</Typography>}
          {description && <Typography variant="body2" color="text.secondary">{description}</Typography>}
        </SectionHeading>
      )}
      {children}
    </Section>
  );
}
