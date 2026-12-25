export type Role = "member" | "lead";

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
  views?: SavedReport[] | null;
  cadence?: number | null;
  expires?: string | null;
  editions?: Edition[] | null;
  history?: HistoryItem[] | null;
  members?: Member[] | null;
};

export type Me = {
  user: string;
  teams: Team[];
  admin: boolean;
  owner: boolean;
};

export type AdminAccount = {
  username: string;
  owner: boolean;
};

export type Developer = {
  username: string;
  seconds: number;
  aiShare: number | null;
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
