import type { Activity } from "../../api/types";
import { duration, formatNumber } from "../../lib/format";
import { filterRows, sum } from "../../lib/report";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function Usage({
  rows,
  prev,
  project,
  person,
  days,
}: {
  rows: Activity[];
  prev?: Activity[];
  project: string;
  person: string;
  days: number;
}) {
  const before = prev ? filterRows(prev, person, project) : undefined;
  const prior = sum(before || []);
  const delta = prior ? Math.round(100 * (sum(rows) / prior - 1)) : null;
  const values = rows.filter(
    (row) =>
      row.Model ||
      row.Category === "ai coding" ||
      row.TokenEvents ||
      row.AIChanges,
  );
  const models = new Map<string, Activity[]>();
  for (const row of values) {
    const name = row.Model || "Без модели";
    models.set(name, [...(models.get(name) || []), row]);
  }
  return (
    <>
      <p className="mt-4 text-sm text-muted-foreground">
        {before?.length
          ? "Предыдущие " +
            days +
            " полных дней · " +
            duration(prior) +
            (delta !== null
              ? " · изменение " + (delta > 0 ? "+" : "") + delta + "%"
              : "")
          : "Недостаточно данных для сравнения с прошлым периодом"}
      </p>
      <Card className="mt-4">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>Использование ИИ</CardTitle>
          <CardDescription>
            События с токенами · {sum(values, "TokenEvents")} из{" "}
            {sum(values, "Events")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!values.length ? (
            <p>Клиенты не передали данные ИИ за этот период.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  {[
                    "Модель",
                    "Время ИИ",
                    "Вход",
                    "Выход",
                    "Кэш",
                    "Изменения строк ИИ",
                  ].map((title, index) => (
                    <TableHead
                      key={title}
                      className={index === 0 ? "" : "text-right"}
                    >
                      {title}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...models.entries()]
                  .sort(
                    (a, b) =>
                      sum(b[1], "InputTokens") - sum(a[1], "InputTokens"),
                  )
                  .map(([model, items]) => (
                    <TableRow key={model}>
                      <TableCell>{model}</TableCell>
                      <TableCell className="text-right">
                        {duration(
                          sum(
                            items.filter((item) => item.Category === "ai coding"),
                          ),
                        )}
                      </TableCell>
                      {(
                        [
                          "InputTokens",
                          "OutputTokens",
                          "CachedTokens",
                          "AIChanges",
                        ] as const
                      ).map((key) => (
                        <TableCell key={key} className="text-right">
                          {formatNumber(sum(items, key))}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            Изменения строк по данным клиентов · ИИ{" "}
            {formatNumber(sum(rows, "AIChanges"))} · человек{" "}
            {formatNumber(sum(rows, "HumanChanges"))}. Прочерк означает, что нет
            ненулевых значений. Токены кэша показаны отдельно и могут входить во
            входные.
          </p>
        </CardContent>
      </Card>
    </>
  );
}
