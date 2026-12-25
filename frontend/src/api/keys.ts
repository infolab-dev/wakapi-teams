export const keys = {
  me: ["me"] as const,
  admins: ["admins"] as const,
  developers: ["developers"] as const,
  reports: (team: number) => ["report", team] as const,
  report: (
    team: number,
    days: number,
    period = "",
    ending = "",
    scope = "",
  ) => ["report", team, days, period, ending, scope] as const,
};
