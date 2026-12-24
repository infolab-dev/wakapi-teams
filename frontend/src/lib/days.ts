export const reportDays = [7, 14, 30, 90] as const;

export type ReportDays = (typeof reportDays)[number];

export function parseDays(value: string | number | null | undefined): ReportDays {
  const days = Number(value);
  return reportDays.includes(days as ReportDays) ? (days as ReportDays) : 7;
}
