import { dbTranslations } from "../../../translate";
import ar from "../../../translate/ar/formats.json";
import en from "../../../translate/en/formats.json";
import es from "../../../translate/es/formats.json";
import type { FormatDialogProps } from "./DeferredFormatDialog";
import ExportDialog from "./ExportDialog";
import ImportDialog from "./ImportDialog";
import SeedDialog from "./SeedDialog";

for (const [language, messages] of Object.entries({ es, en, ar })) {
  if (!dbTranslations.hasResourceBundle(language, "formats")) dbTranslations.addResourceBundle(language, "formats", messages);
}

export default function FormatDialogs(props: FormatDialogProps) {
  switch (props.kind) {
    case "import": return <ImportDialog {...props} />;
    case "export": return <ExportDialog {...props} />;
    case "seeds": return <SeedDialog {...props} />;
  }
}
