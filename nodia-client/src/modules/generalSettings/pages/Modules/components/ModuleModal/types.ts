import type { ModuleFormData } from "../../types";

export type { ModuleFormData };

export type ModuleModalProps = {
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
  onSubmit: (data: ModuleFormData) => void | Promise<void>;
  initialData?: ModuleFormData | null;
  isSubmitting?: boolean;
};
