import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { keys } from "../api/keys";
import { useReport } from "../api/queries";
import { FilterOption, FilterSelect } from "../components/FilterSelect";
import { Usage } from "../features/ai/Usage";
import { Bars, Days } from "../features/report/Charts";
import { parseDays, reportDays } from "../lib/days";
import { duration, formatNumber } from "../lib/format";
import { filterRows, sum, unique } from "../lib/report";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function aiRows<
  T extends {
    Category: string;
    Model: string;
    TokenEvents: number;
    AIChanges: number;
  },
>(rows: T[]) {
  return rows.filter(
    (row) =>
      row.Model ||
      row.Category === "ai coding" ||
      row.TokenEvents ||
      row.AIChanges,
  );
}

export function AIPage() {
  const [params, setParams] = useSearchParams();
  const days = parseDays(params.get("days"));
  const person = params.get("person") || "";
  const project = params.get("project") || "";
  const current = useReport(0, days, undefined, undefined, "all");
  const previous = useReport(0, days, "previous", undefined, "all");
  const client = useQueryClient();
  const list = current.data?.rows || [];
  const rows = filterRows(list, person, project);
  const ai = aiRows(rows);
  const coding = sum(
    rows.filter((row) => ["coding", "ai coding"].includes(row.Category)),
  );
  const aiTime = sum(rows.filter((row) => row.Category === "ai coding"));

  function update(next: Record<string, string>) {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) merged.set(key, value);
      else merged.delete(key);
    }
    setParams(merged);
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-medium tracking-tight max-[600px]:text-2xl">
          AI
        </h1>
        <nav className="flex max-w-full flex-wrap gap-2">
          <FilterSelect
            label="Период"
            value={String(days)}
            onValueChange={(value) =>
              update({ days: value, person: "", project: "" })
            }
            className="min-w-[120px]"
          >
            {reportDays.map((value) => (
              <FilterOption key={value} value={String(value)}>
                {value} дней
              </FilterOption>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Участник"
            value={person}
            onValueChange={(value) => update({ person: value })}
            className="min-w-[160px]"
          >
            <FilterOption value="">Все пользователи</FilterOption>
            {person && !current.data?.users?.includes(person) && (
              <FilterOption value={person}>{person}</FilterOption>
            )}
            {current.data?.users?.map((user) => (
              <FilterOption key={user} value={user}>
                {user}
              </FilterOption>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Проект"
            value={project}
            onValueChange={(value) => update({ project: value })}
            className="min-w-[150px]"
          >
            <FilterOption value="">Все проекты</FilterOption>
            {project && !unique(list, "Project").includes(project) && (
              <FilterOption value={project}>{project}</FilterOption>
            )}
            {unique(list, "Project").map((item) => (
              <FilterOption key={item} value={item}>
                {item}
              </FilterOption>
            ))}
          </FilterSelect>
          <Button
            variant="outline"
            onClick={() =>
              client.invalidateQueries({ queryKey: keys.reports(0) })
            }
          >
            Обновить
          </Button>
        </nav>
      </div>
      {current.isPending ? (
        <div className="mt-5 space-y-3">
          <Skeleton className="h-24 w-full" />
          <p className="text-sm text-muted-foreground">Загрузка…</p>
        </div>
      ) : current.error ? (
        <Alert variant="destructive" className="mt-5">
          <AlertDescription>{current.error.message}</AlertDescription>
        </Alert>
      ) : !rows.length ? (
        <Card className="mt-5">
          <CardHeader>
            <CardTitle>Нет событий</CardTitle>
            <CardDescription>
              За этот период событий нет. Проверьте фильтры и подключение к
              Wakapi.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-4 gap-4 max-[780px]:grid-cols-2">
            {(
              [
                ["Время с ИИ", duration(aiTime)],
                [
                  "Доля ИИ в разработке",
                  coding ? Math.round((100 * aiTime) / coding) + "%" : "—",
                ],
                ["Входные токены", formatNumber(sum(rows, "InputTokens"))],
                ["Выходные токены", formatNumber(sum(rows, "OutputTokens"))],
              ] as const
            ).map(([label, value]) => (
              <Card key={label}>
                <CardHeader>
                  <CardDescription>{label}</CardDescription>
                  <CardTitle className="text-2xl tracking-tight max-[780px]:text-xl">
                    {value}
                  </CardTitle>
                </CardHeader>
              </Card>
            ))}
          </div>
          <Usage
            rows={rows}
            prev={previous.data?.rows}
            project={project}
            person={person}
            days={days}
          />
          {ai.length > 0 && (
            <>
              <Days rows={ai} days={days} to={current.data!.to} />
              <div className="mt-4 grid grid-cols-2 gap-4 max-[780px]:grid-cols-1">
                {(
                  [
                    ["User", "Разработчики"],
                    ["Model", "Модели"],
                    ["Project", "Проекты"],
                    ["Editor", "Редакторы и агенты"],
                  ] as const
                ).map(([field, title]) => (
                  <Bars key={field} field={field} title={title} rows={ai} />
                ))}
              </div>
            </>
          )}
          <p className="mt-4 text-sm text-muted-foreground">
            Раздел показывает использование ИИ по всей установке. Токены и
            изменения строк берутся из событий клиентов. Это оценка активности,
            не табель рабочего времени.
          </p>
        </>
      )}
    </>
  );
}
