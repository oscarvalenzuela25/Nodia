import type { ModuleGroupFormData } from "../../types";

export type { ModuleGroupFormData };

export type ModuleGroupModalProps = {
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
  onSubmit: (data: ModuleGroupFormData) => void | Promise<void>;
  initialData?: ModuleGroupFormData | null;
  isSubmitting?: boolean;
};
