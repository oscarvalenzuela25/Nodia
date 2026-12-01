import type { BusinessEntity, BusinessFormData } from "../../../../infrastructure/types";

export interface BusinessModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: BusinessFormData) => void;
  initialData?: Pick<BusinessEntity, "id" | "name" | "is_active" | "translates"> | null;
  isSubmitting?: boolean;
}
