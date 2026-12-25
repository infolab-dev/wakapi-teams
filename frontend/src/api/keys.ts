export const keys = {
  me: ["me"] as const,
  reports: (team: number) => ["report", team] as const,
  report: (
    team: number,
    days: number,
    period = "",
    ending = "",
  ) => ["report", team, days, period, ending] as const,
};
