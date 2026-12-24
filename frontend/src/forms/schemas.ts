import { z } from "zod";

export const loginSchema = z.object({
  key: z.string().trim().min(8, "Ключ слишком короткий").max(512),
});

export const nameSchema = z.object({
  value: z.string().trim().min(1, "Введите значение").max(64),
});

export const orgSchema = z.object({
  org: z.string().trim().min(1).max(64),
});

export const privacySchema = z.object({
  scope: z.string().trim().min(1, "Укажите проекты").max(120),
});

export const priceSchema = z.object({
  model: z.string().trim().min(1).max(128),
  effective: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  input: z.coerce.number().min(0).max(1_000_000),
  output: z.coerce.number().min(0).max(1_000_000),
  cached: z.coerce.number().min(0).max(1_000_000),
});

export const savedReportSchema = z.object({
  name: z.string().trim().min(1).max(40),
  hours: z.coerce.number().min(0).max(100000),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type NameValues = z.infer<typeof nameSchema>;
export type OrgValues = z.infer<typeof orgSchema>;
export type PrivacyValues = z.infer<typeof privacySchema>;
export type PriceValues = z.infer<typeof priceSchema>;
export type SavedReportValues = z.infer<typeof savedReportSchema>;
