export const keys = {
  me: ["me"] as const,
  reports: (team: number) => ["report", team] as const,
  report: (
    team: number,
    days: number,
    period = "",
    ending = "",
  ) => ["report", team, days, period, ending] as const,
  gitSources: (team: number) => ["git-sources", team] as const,
  git: (team: number, days: number, source: string) =>
    ["git", team, days, source] as const,
};
