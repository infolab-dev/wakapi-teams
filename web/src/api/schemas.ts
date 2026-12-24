import { z } from "zod";

const roleSchema = z.enum(["member", "lead", "viewer"]);

export const memberSchema = z.object({
  user: z.string(),
  active: z.boolean(),
  role: roleSchema,
});

export const savedReportSchema = z.object({
  team: z.number().optional(),
  username: z.string().optional(),
  name: z.string(),
  days: z.number(),
  person: z.string(),
  project: z.string(),
  hours: z.number(),
});

export const priceSchema = z.object({
  team: z.number().optional(),
  model: z.string(),
  effective: z.string(),
  input: z.number(),
  output: z.number(),
  cached: z.number(),
});

export const historySchema = z.object({
  id: z.number(),
  actor: z.string(),
  action: z.string(),
  target: z.string(),
  created: z.string(),
});

export const editionSchema = z.object({
  ending: z.string(),
  days: z.number(),
});

export const teamSchema = z.object({
  id: z.number(),
  name: z.string(),
  owner: z.string(),
  joined: z.union([z.string(), z.boolean(), z.null()]),
  organization: z.string(),
  role: roleSchema,
  projects: z.string(),
  delegated_at: z.string().nullable(),
  views: z.array(savedReportSchema).nullable().optional(),
  cadence: z.number().nullable().optional(),
  expires: z.string().nullable().optional(),
  editions: z.array(editionSchema).nullable().optional(),
  prices: z.array(priceSchema).nullable().optional(),
  history: z.array(historySchema).nullable().optional(),
  members: z.array(memberSchema).nullable().optional(),
});

export const meSchema = z.object({
  user: z.string(),
  teams: z.array(teamSchema),
  admin: z.boolean(),
});

export const activitySchema = z.object({
  User: z.string(),
  Day: z.string(),
  Project: z.string(),
  Editor: z.string(),
  Language: z.string(),
  Category: z.string(),
  Model: z.string(),
  Seconds: z.number(),
  Events: z.number(),
  InputTokens: z.number(),
  OutputTokens: z.number(),
  CachedTokens: z.number(),
  AIChanges: z.number(),
  HumanChanges: z.number(),
  TokenEvents: z.number(),
});

export const reportSchema = z.object({
  from: z.string(),
  to: z.string(),
  users: z.array(z.string()),
  rows: z.array(activitySchema),
});

export const gitChoiceSchema = z.object({
  ID: z.string(),
  Provider: z.string(),
  Repo: z.string(),
  Host: z.string(),
});

export const gitChoicesSchema = z.array(gitChoiceSchema);

export const gitStatsSchema = z.object({
  Repo: z.string(),
  Commits: z.number(),
  Opened: z.number(),
  Merged: z.number(),
  MergeSample: z.number(),
  Reviewed: z.number(),
  Sample: z.number(),
  MeanMergeHours: z.number(),
  MeanReviewHours: z.number(),
  Truncated: z.boolean(),
});

export const integrationSchema = z.object({
  token: z.string(),
});
