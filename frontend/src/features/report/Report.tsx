import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { keys } from "../../api/keys";
import type { SavedReport } from "../../api/types";
import { FilterOption, FilterSelect } from "../../components/FilterSelect";
import { Usage } from "../ai/Usage";
import { SavedReports } from "../saved-reports/SavedReports";
import { useReport } from "../../api/queries";
import { downloadCsv } from "../../lib/csv";
import { parseDays, reportDays } from "../../lib/days";
import { duration } from "../../lib/format";
import { filterRows, sum, unique } from "../../lib/report";
import { Bars, Days } from "./Charts";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function Report({
  team,
  own,
  views,
  scope,
  title,
  personLock,
}: {
  team: number;
  own: boolean;
  views?: SavedReport[] | null;
  scope?: "all";
  title?: string;
  personLock?: string;
}) {
  const [params, setParams] = useSearchParams();
  const days = parseDays(params.get("days"));
  const person = personLock || params.get("person") || "";
  const project = params.get("project") || "";
  const current = useReport(team, days, undefined, undefined, scope);
  const previous = useReport(team, days, "previous", undefined, scope);
  const client = useQueryClient();
  const list = current.data?.rows || [];
  const rows = filterRows(list, person, project);
  const coding = sum(
    rows.filter((row) => ["coding", "ai coding"].includes(row.Category)),
  );
  const ai = sum(rows.filter((row) => row.Category === "ai coding"));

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
        <h2 className="text-xl font-medium tracking-tight">
          {title ||
            (scope === "all"
              ? "Разработчики"
              : own
                ? "Обзор команды"
                : "Моя статистика")}
        </h2>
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
          {own && !personLock && (
            <FilterSelect
              label="Участник"
              value={person}
              onValueChange={(value) => update({ person: value })}
              className="min-w-[160px]"
            >
              <FilterOption value="">
                {scope === "all" ? "Все пользователи" : "Все участники"}
              </FilterOption>
              {person && !current.data?.users?.includes(person) && (
                <FilterOption value={person}>{person}</FilterOption>
              )}
              {current.data?.users?.map((user) => (
                <FilterOption key={user} value={user}>
                  {user}
                </FilterOption>
              ))}
            </FilterSelect>
          )}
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
              client.invalidateQueries({ queryKey: keys.reports(team) })
            }
          >
            Обновить
          </Button>
          <Button disabled={!rows.length} onClick={() => downloadCsv(rows)}>
            CSV
          </Button>
        </nav>
      </div>
      {team > 0 && (
        <SavedReports
          team={team}
          items={views}
          person={person}
          project={project}
          days={days}
          total={current.data ? sum(rows) : null}
          onApply={(view) =>
            update({
              days: String(parseDays(view.days)),
              person: view.person,
              project: view.project,
            })
          }
        />
      )}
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
                ["Активное время", duration(sum(rows))],
                ["Проекты", unique(rows, "Project").length],
                ["Время с ИИ", duration(ai)],
                [
                  "Доля ИИ в разработке",
                  coding ? Math.round((100 * ai) / coding) + "%" : "—",
                ],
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
          <Days rows={rows} days={days} to={current.data!.to} />
          <div className="mt-4 grid grid-cols-2 gap-4 max-[780px]:grid-cols-1">
            {(
              [
                ["User", "Рейтинг по активному времени"],
                ["Project", "Проекты"],
                ["Editor", "Редакторы и агенты"],
                ["Language", "Языки"],
              ] as const
            ).map(([field, title]) => (
              <Bars key={field} field={field} title={title} rows={rows} />
            ))}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Учитываются промежутки до двух минут между событиями одного человека.
            Доля ИИ считается от времени разработки. Это оценка активности, не
            табель рабочего времени.
          </p>
        </>
      )}
    </>
  );
}
