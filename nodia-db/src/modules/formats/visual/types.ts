export type VisualFormat = "svg" | "png" | "jpeg" | "pdf";

export type VisualOptions = {
  background: string;
  paper: string;
  text: string;
  muted: string;
  primary: string;
  divider: string;
  tableWidth?: number;
  connector?: "orthogonal" | "curved";
  showDataTypes?: boolean;
  showCardinality?: boolean;
  showRelationshipLabels?: boolean;
  showComments?: boolean;
  direction?: "ltr" | "rtl";
  labels?: {
    untitledNote?: string;
    noColumns?: string;
    viewSummary?: (columns: number, joins: number) => string;
  };
};
