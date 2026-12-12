export interface ViewOptions {
  snap: boolean;
  showGrid: boolean;
  connector: "curved" | "orthogonal";
  tableWidth: number;
  multiSelect: boolean;
  showComments: boolean;
  showDataTypes: boolean;
  showCardinality: boolean;
  showRelationshipLabels: boolean;
  showDebugCoordinates: boolean;
  showFieldSummary: boolean;
  strictMode: boolean;
}

const defaults: ViewOptions = {
  snap: true, showGrid: true, connector: "curved", tableWidth: 220, multiSelect: false,
  showComments: false, showDataTypes: true, showCardinality: true, showRelationshipLabels: true,
  showDebugCoordinates: false, showFieldSummary: true, strictMode: false,
};
const key = "nodia-db-view";

export function readViewOptions(): ViewOptions {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (parsed && typeof parsed === "object") {
      const options = parsed as Partial<ViewOptions>;
      return {
        snap: options.snap !== false, showGrid: options.showGrid !== false,
        connector: options.connector === "orthogonal" ? "orthogonal" : "curved",
        tableWidth: Number.isFinite(options.tableWidth) ? Math.max(160, Math.min(640, options.tableWidth ?? 220)) : 220,
        multiSelect: options.multiSelect === true,
        showComments: options.showComments === true,
        showDataTypes: options.showDataTypes !== false,
        showCardinality: options.showCardinality !== false,
        showRelationshipLabels: options.showRelationshipLabels !== false,
        showDebugCoordinates: options.showDebugCoordinates === true,
        showFieldSummary: options.showFieldSummary !== false,
        strictMode: options.strictMode === true,
      };
    }
  } catch {
    // The view still works when browser storage is unavailable.
  }
  return defaults;
}

export function storeViewOptions(options: ViewOptions) {
  localStorage.setItem(key, JSON.stringify(options));
}
