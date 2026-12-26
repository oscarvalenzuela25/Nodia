import type { BusinessEntity, BusinessFormData } from "../../../../infrastructure/types";

export interface BusinessModalProps {
  open: boolean;
  onClose: () => void;
  onExited?: () => void;
  onSubmit: (data: BusinessFormData) => void | Promise<void>;
  initialData?: Pick<BusinessEntity, "id" | "name" | "is_active" | "translates"> | null;
  editActivity?: boolean;
  isSubmitting?: boolean;
}
