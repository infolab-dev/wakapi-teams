import type { Activity } from "../api/types";

export function sum(rows: Activity[], key: keyof Activity = "Seconds") {
  return rows.reduce((total, row) => total + Number(row[key] || 0), 0);
}

export function unique(rows: Activity[], key: keyof Activity) {
  return [...new Set(rows.map((row) => String(row[key])))].sort();
}

export function groupSeconds(rows: Activity[], key: keyof Activity) {
  const grouped = new Map<string, number>();
  for (const row of rows) {
    const name = String(row[key]);
    grouped.set(name, (grouped.get(name) || 0) + row.Seconds);
  }
  return [...grouped].sort((a, b) => b[1] - a[1]);
}

export function filterRows(
  rows: Activity[],
  person: string,
  project: string,
) {
  return rows.filter(
    (row) =>
      (!person || row.User === person) && (!project || row.Project === project),
  );
}
