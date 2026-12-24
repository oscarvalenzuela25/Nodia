import type { FormatDialogProps } from "./DeferredFormatDialog";
import ImportDialog from "./ImportDialog";
import SeedDialog from "./SeedDialog";

export default function FormatDialogs(props: FormatDialogProps) {
  switch (props.kind) {
    case "import": return <ImportDialog {...props} />;
    case "seeds": return <SeedDialog {...props} />;
  }
}
