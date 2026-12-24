import ExpandMoreOutlined from "@mui/icons-material/ExpandMoreOutlined";
import { Box, Typography } from "@mui/material";
import { useId, useState, type ReactNode } from "react";
import { SourceBody, SourceCard, SourceCount, SourceHeading, SourceToggle } from "./styles";

interface LibrarySectionProps {
  title: string;
  icon: ReactNode;
  count?: number;
  caption?: string;
  busy?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}

export default function LibrarySection({ title, icon, count, caption, busy, actions, children }: LibrarySectionProps) {
  const headingId = useId();
  const contentId = useId();
  const [expanded, setExpanded] = useState(true);

  return (
    <SourceCard aria-labelledby={headingId} aria-busy={busy || undefined}>
      <SourceHeading>
        <Box component="h3" sx={{ m: 0, minWidth: 0 }}>
          <SourceToggle
            id={headingId}
            aria-expanded={expanded}
            aria-controls={contentId}
            onClick={() => setExpanded(!expanded)}
          >
            <ExpandMoreOutlined fontSize="small" aria-hidden />
            <span className="source-icon">{icon}</span>
            <span>{title}</span>
            {count !== undefined && <SourceCount>{count}</SourceCount>}
          </SourceToggle>
        </Box>
        {actions}
      </SourceHeading>
      <SourceBody id={contentId} hidden={!expanded}>
        {caption && <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          <bdi>{caption}</bdi>
        </Typography>}
        {children}
      </SourceBody>
    </SourceCard>
  );
}
