import type { Activity } from "../api/types";

export function csvCell(value: unknown) {
  return (
    '"' +
    String(value)
      .replace(/^([\s]*[=+@-]|[\t\r\n])/, "'$1")
      .replaceAll('"', '""') +
    '"'
  );
}

export function downloadCsv(rows: Activity[]) {
  const body = [Object.keys(rows[0]), ...rows.map((row) => Object.values(row))]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
  const link = document.createElement("a");
  link.download = "wakapi-teams.csv";
  link.href = URL.createObjectURL(
    new Blob(["\uFEFF", body], { type: "text/csv" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
