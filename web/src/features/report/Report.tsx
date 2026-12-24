import { useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "react-router";
import { keys } from "../../api/keys";
import type { Price, SavedReport } from "../../api/types";
import { Alert, Button, Card, Select } from "../../components/ui";
import { Usage } from "../ai/Usage";
import { Git } from "../git/Git";
import { Prices } from "../prices/Prices";
import { SavedReports } from "../saved-reports/SavedReports";
import { useReport } from "../../api/queries";
import { downloadCsv } from "../../lib/csv";
import { parseDays, reportDays } from "../../lib/days";
import { duration } from "../../lib/format";
import { filterRows, sum, unique } from "../../lib/report";
import { Bars, Days } from "./Charts";

export function Report({
  team,
  owner,
  own,
  prices,
  views,
}: {
  team: number;
  owner: boolean;
  own: boolean;
  prices: Price[];
  views?: SavedReport[] | null;
}) {
  const [params, setParams] = useSearchParams();
  const days = parseDays(params.get("days"));
  const person = params.get("person") || "";
  const project = params.get("project") || "";
  const current = useReport(team, days);
  const previous = useReport(team, days, "previous");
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
        <h2 className="my-2 text-[20px] tracking-[-0.04em]">
          {own ? "Обзор команды" : "Моя активность"}
        </h2>
        <nav className="my-3 flex max-w-full flex-wrap gap-3 max-[780px]:gap-1.5">
          <Select
            aria-label="Период"
            className="max-w-[230px] max-[780px]:max-w-full max-[780px]:text-[14px]"
            value={days}
            onChange={(event) =>
              update({ days: event.target.value, person: "", project: "" })
            }
          >
            {reportDays.map((value) => (
              <option key={value} value={value}>
                {value} дней
              </option>
            ))}
          </Select>
          {own && (
            <Select
              aria-label="Участник"
              className="max-w-[230px] max-[780px]:max-w-full"
              value={person}
              onChange={(event) => update({ person: event.target.value })}
            >
              <option value="">Все участники</option>
              {person && !current.data?.users?.includes(person) && (
                <option value={person}>{person}</option>
              )}
              {current.data?.users?.map((user) => (
                <option key={user}>{user}</option>
              ))}
            </Select>
          )}
          <Select
            aria-label="Проект"
            className="max-w-[230px] max-[780px]:max-w-full"
            value={project}
            onChange={(event) => update({ project: event.target.value })}
          >
            <option value="">Все проекты</option>
            {project && !unique(list, "Project").includes(project) && (
              <option value={project}>{project}</option>
            )}
            {unique(list, "Project").map((item) => (
              <option key={item}>{item}</option>
            ))}
          </Select>
          <Button
            tone="light"
            onClick={() =>
              client.invalidateQueries({ queryKey: keys.reports(team) })
            }
          >
            Обновить
          </Button>
          <Button disabled={!rows.length} onClick={() => downloadCsv(rows)}>
            ↓ CSV
          </Button>
        </nav>
      </div>
      {owner && <Git key={days} team={team} days={days} />}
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
      {current.isPending ? (
        <p>Загрузка…</p>
      ) : current.error ? (
        <Alert>{current.error.message}</Alert>
      ) : !rows.length ? (
        <Card>
          За этот период событий нет. Проверьте фильтры и подключение к Wakapi.
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-4 max-[780px]:grid-cols-2">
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
              <Card key={label} className="m-0">
                <small className="text-muted">{label}</small>
                <strong className="mt-1.5 block text-[26px] tracking-[-1px] max-[780px]:text-[20px]">
                  {value}
                </strong>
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
          {owner && (
            <Prices rows={rows} prices={prices} team={team} />
          )}
          <Days rows={rows} days={days} to={current.data!.to} />
          <div className="grid grid-cols-2 gap-4 max-[780px]:grid-cols-1">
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
          <p>
            Учитываются промежутки до двух минут между событиями одного человека.
            Доля ИИ считается от времени разработки. Это оценка активности, не
            табель рабочего времени.
          </p>
        </>
      )}
    </>
  );
}
