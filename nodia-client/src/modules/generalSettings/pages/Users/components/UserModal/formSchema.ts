import { z } from "zod";

export const userEditorSchema = z.object({
  isActive: z.boolean(),
  name: z.string().trim(),
  email: z.string().trim().min(1, "users:form.email_required").pipe(
    z.email({ error: "users:form.email_invalid" }),
  ),
  roles: z.array(z.string()),
  modules: z.array(z.string()),
  imageUrl: z.string().trim(),
});

export type UserEditorValues = z.infer<typeof userEditorSchema>;
