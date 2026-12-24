export type Role = "member" | "lead" | "viewer";

export type Member = {
  user: string;
  active: boolean;
  role: Role;
};

export type SavedReport = {
  team?: number;
  username?: string;
  name: string;
  days: number;
  person: string;
  project: string;
  hours: number;
};

export type Price = {
  team?: number;
  model: string;
  effective: string;
  input: number;
  output: number;
  cached: number;
};

export type HistoryItem = {
  id: number;
  actor: string;
  action: string;
  target: string;
  created: string;
};

export type Edition = {
  ending: string;
  days: number;
};

export type Team = {
  id: number;
  name: string;
  owner: string;
  joined: string | boolean | null;
  organization: string;
  role: Role;
  projects: string;
  delegated_at: string | null;
  views?: SavedReport[] | null;
  cadence?: number | null;
  expires?: string | null;
  editions?: Edition[] | null;
  prices?: Price[] | null;
  history?: HistoryItem[] | null;
  members?: Member[] | null;
};

export type Me = {
  user: string;
  teams: Team[];
  admin: boolean;
};

export type Activity = {
  User: string;
  Day: string;
  Project: string;
  Editor: string;
  Language: string;
  Category: string;
  Model: string;
  Seconds: number;
  Events: number;
  InputTokens: number;
  OutputTokens: number;
  CachedTokens: number;
  AIChanges: number;
  HumanChanges: number;
  TokenEvents: number;
};

export type Report = {
  from: string;
  to: string;
  users: string[];
  rows: Activity[];
};

export type GitChoice = {
  ID: string;
  Provider: string;
  Repo: string;
  Host: string;
};

export type GitStats = {
  Repo: string;
  Commits: number;
  Opened: number;
  Merged: number;
  MergeSample: number;
  Reviewed: number;
  Sample: number;
  MeanMergeHours: number;
  MeanReviewHours: number;
  Truncated: boolean;
};
