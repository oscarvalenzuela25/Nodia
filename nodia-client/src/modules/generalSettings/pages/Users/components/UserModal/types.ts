import type { EntityWithTranslates } from "../../utils";

export type UserFormData = {
  id?: string;
  name?: string | null;
  email: string;
  roles: string[];
  modules?: string[];
  isActive: boolean;
  imageUrl?: string | null;
};

export type UserModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: UserFormData) => void | Promise<void>;
  onExited?: () => void;
  initialData?: UserFormData | null;
  assignmentLabels?: {
    roles: Array<EntityWithTranslates | string>;
    modules: Array<EntityWithTranslates | string>;
  };
  isSubmitting?: boolean;
};
