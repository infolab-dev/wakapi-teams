import type { Activity } from "../../api/types";
import { Card } from "../../components/ui";
import { duration } from "../../lib/format";
import { groupSeconds, sum } from "../../lib/report";

export function Bars({
  title,
  rows,
  field,
}: {
  title: string;
  rows: Activity[];
  field: keyof Activity;
}) {
  const data = groupSeconds(rows, field);
  const total = sum(rows);
  return (
    <Card className="m-0">
      <h2 className="mb-3.5 mt-0 text-[20px] tracking-[-0.04em]">{title}</h2>
      <div className="max-h-[310px] overflow-auto">
        {data.map(([name, seconds]) => (
          <div key={name} className="py-1.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="break-words">{name}</span>
              <b className="text-[13px]">{duration(seconds)}</b>
            </div>
            <progress max={total || 1} value={seconds} />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function Days({
  rows,
  days,
  to,
}: {
  rows: Activity[];
  days: number;
  to: string;
}) {
  const points = new Map(groupSeconds(rows, "Day"));
  const max = Math.max(1, ...points.values());
  const start = Date.parse(to) + 7 * 3600000 - (days - 1) * 86400000;
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(start + i * 86400000).toISOString().slice(0, 10),
  );
  return (
    <Card>
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-[20px] tracking-[-0.04em]">Активность по дням</h2>
        <small className="text-muted">UTC+7</small>
      </div>
      <svg
        viewBox="0 0 840 130"
        width="100%"
        role="img"
        aria-label="Активное время по дням"
      >
        {[10, 60, 110].map((y) => (
          <path key={y} d={"M0 " + y + "H840"} stroke="#e6eaf4" />
        ))}
        {dates.map((day, i) => {
          const width = 840 / days;
          const seconds = points.get(day) || 0;
          const height = (100 * seconds) / max;
          return (
            <g key={day}>
              <title>
                {day} · {duration(seconds)}
              </title>
              <rect
                x={i * width + width * 0.18}
                width={width * 0.64}
                rx={Math.min(5, width * 0.2)}
                y={110 - height}
                height={height || 1}
                fill="#6653df"
              />
              {i % Math.ceil(days / 10) === 0 && (
                <text
                  x={i * width + width / 2}
                  y="128"
                  textAnchor="middle"
                  fontSize="12"
                  fill="#637089"
                >
                  {day.slice(8)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </Card>
  );
}
