import type { Activity } from "../../api/types";
import { Card } from "../../components/ui";
import { duration, formatNumber } from "../../lib/format";
import { filterRows, sum } from "../../lib/report";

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
      <p className="text-[13px] text-muted">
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
      <Card>
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-[20px] tracking-[-0.04em]">Использование ИИ</h2>
          <small className="text-muted">
            События с токенами · {sum(values, "TokenEvents")} из{" "}
            {sum(values, "Events")}
          </small>
        </div>
        {!values.length ? (
          <p>Клиенты не передали данные ИИ за этот период.</p>
        ) : (
          <div className="overflow-auto">
            <table className="w-full border-collapse whitespace-nowrap tabular-nums">
              <thead>
                <tr>
                  {[
                    "Модель",
                    "Время ИИ",
                    "Вход",
                    "Выход",
                    "Кэш",
                    "Изменения строк ИИ",
                  ].map((title) => (
                    <th
                      key={title}
                      className="bg-[#f7f8fb] px-3 py-3 text-right text-[12px] text-muted first:text-left"
                    >
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...models.entries()]
                  .sort(
                    (a, b) =>
                      sum(b[1], "InputTokens") - sum(a[1], "InputTokens"),
                  )
                  .map(([model, items]) => (
                    <tr key={model}>
                      <td className="border-b border-[#edf0f6] px-3 py-3 text-left">
                        {model}
                      </td>
                      <td className="border-b border-[#edf0f6] px-3 py-3 text-right">
                        {duration(
                          sum(
                            items.filter((item) => item.Category === "ai coding"),
                          ),
                        )}
                      </td>
                      {(
                        [
                          "InputTokens",
                          "OutputTokens",
                          "CachedTokens",
                          "AIChanges",
                        ] as const
                      ).map((key) => (
                        <td
                          key={key}
                          className="border-b border-[#edf0f6] px-3 py-3 text-right"
                        >
                          {formatNumber(sum(items, key))}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mb-0.5 text-[13px]">
          Изменения строк по данным клиентов · ИИ {formatNumber(sum(rows, "AIChanges"))}{" "}
          · человек {formatNumber(sum(rows, "HumanChanges"))}. Прочерк означает, что
          нет ненулевых значений. Токены кэша показаны отдельно и могут входить во
          входные.
        </p>
      </Card>
    </>
  );
}
