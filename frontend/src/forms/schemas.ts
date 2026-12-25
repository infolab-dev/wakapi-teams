import { z } from "zod";

export const passwordLoginSchema = z.object({
  username: z.string().trim().min(1, "Введите логин Wakapi").max(255),
  password: z.string().min(1, "Введите пароль Wakapi").max(512),
});

export const keyLoginSchema = z.object({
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

export const savedReportSchema = z.object({
  name: z.string().trim().min(1).max(40),
  hours: z.coerce.number().min(0).max(100000),
});

export type PasswordLoginValues = z.infer<typeof passwordLoginSchema>;
export type KeyLoginValues = z.infer<typeof keyLoginSchema>;
export type LoginValues = PasswordLoginValues | KeyLoginValues;
export type NameValues = z.infer<typeof nameSchema>;
export type OrgValues = z.infer<typeof orgSchema>;
export type PrivacyValues = z.infer<typeof privacySchema>;
export type SavedReportValues = z.infer<typeof savedReportSchema>;
