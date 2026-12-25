import type { Activity } from "../../api/types";
import { duration } from "../../lib/format";
import { groupSeconds, sum } from "../../lib/report";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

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
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="max-h-[310px] overflow-auto">
        {data.map(([name, seconds]) => (
          <div key={name} className="py-1.5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
              <span className="break-words">{name}</span>
              <b className="text-xs">{duration(seconds)}</b>
            </div>
            <Progress value={total ? (100 * seconds) / total : 0} />
          </div>
        ))}
      </CardContent>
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
    <Card className="mt-4">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>Активность по дням</CardTitle>
        <CardDescription>UTC+7</CardDescription>
      </CardHeader>
      <CardContent>
        <svg
          viewBox="0 0 840 130"
          width="100%"
          role="img"
          aria-label="Активное время по дням"
        >
          {[10, 60, 110].map((y) => (
            <path
              key={y}
              d={"M0 " + y + "H840"}
              className="stroke-border"
            />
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
                  className="fill-primary"
                />
                {i % Math.ceil(days / 10) === 0 && (
                  <text
                    x={i * width + width / 2}
                    y="128"
                    textAnchor="middle"
                    fontSize="12"
                    className="fill-muted-foreground"
                  >
                    {day.slice(8)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </CardContent>
    </Card>
  );
}
