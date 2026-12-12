import { z } from "zod";

export const schemaName = z.string().trim().min(1).max(120);
