import type { RoleFormData, ActionOption } from "../../types";

export type { RoleFormData, ActionOption };

export type RoleModalProps = {
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
  onSubmit: (data: RoleFormData) => void | Promise<void>;
  initialData?: RoleFormData | null;
  availableActions?: ActionOption[];
  isSubmitting?: boolean;
};
