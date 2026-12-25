import { useState } from "react";
import type { Team } from "../../api/types";
import { ConfirmAction } from "../../components/ConfirmAction";
import { FilterOption, FilterSelect } from "../../components/FilterSelect";
import { fetchReport, useIntegrationMutation } from "../../api/queries";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";

export function Schedule({ team }: { team: Team }) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [summary, setSummary] = useState("");
  const integration = useIntegrationMutation(team.id);

  async function run(action: string, days?: number) {
    try {
      setError("");
      const result = await integration.mutateAsync({ action, days });
      setToken(result.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось выполнить запрос");
    }
  }

  async function open(edition: { ending: string; days: number }) {
    try {
      const report = await fetchReport(team.id, edition.days, edition.ending);
      const total = report.rows.reduce((sum, row) => sum + row.Seconds, 0);
      const ai = report.rows.reduce(
        (sum, row) => sum + (row.Category === "ai coding" ? row.Seconds : 0),
        0,
      );
      setSummary(
        edition.ending +
          " · " +
          edition.days +
          " дн. · " +
          (total / 3600).toFixed(2) +
          " ч · с ИИ " +
          (ai / 3600).toFixed(2) +
          " ч · активных участников " +
          new Set(report.rows.map((row) => row.User)).size,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось открыть выпуск");
    }
  }

  return (
    <Collapsible className="rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
      <CollapsibleTrigger className="cursor-pointer text-sm font-medium">
        Расписание и доступ к API
      </CollapsibleTrigger>
      <CollapsibleContent className="space-y-3 pt-3">
        <p className="text-sm text-muted-foreground">
          Сводки за полные периоды доступны только здесь. Данные пересчитываются
          с текущими разрешениями. Дата — начало следующего периода по UTC+7.
        </p>
        <FilterSelect
          label="Расписание"
          value={String(team.cadence || 0)}
          disabled={integration.isPending}
          onValueChange={(value) => run("schedule", Number(value))}
        >
          <FilterOption value="0">Отключено</FilterOption>
          <FilterOption value="1">Каждый день</FilterOption>
          <FilterOption value="7">Каждый понедельник</FilterOption>
        </FilterSelect>
        <nav className="flex flex-wrap gap-2">
          {team.editions?.map((edition) => (
            <Button
              variant="secondary"
              key={edition.ending + edition.days}
              onClick={() => open(edition)}
            >
              {edition.ending} · {edition.days} дн.
            </Button>
          ))}
        </nav>
        {summary && <p>{summary}</p>}
        <p className="text-sm text-muted-foreground">
          Токен открывает доступ к отчётам этой команды на 30 дней. Храните его
          как пароль. Новый токен заменяет предыдущий.
        </p>
        {team.expires && (
          <p className="flex flex-wrap items-center gap-2">
            Действует до {new Date(team.expires).toLocaleDateString("ru-RU")}
            <Button variant="destructive" onClick={() => run("revoke")}>
              Отозвать
            </Button>
          </p>
        )}
        <ConfirmAction
          title="Создать токен?"
          description="Токен даёт чтение статистики этой команды. Новый токен заменяет предыдущий."
          confirmLabel="Создать"
          variant="default"
          onConfirm={() => run("issue")}
        >
          Создать токен
        </ConfirmAction>
        {token && (
          <div className="flex flex-wrap items-center gap-2">
            <Input
              readOnly
              value={token}
              aria-label="Токен"
              onFocus={(event) => event.target.select()}
            />
            <Button variant="outline" onClick={() => setToken("")}>
              Скрыть
            </Button>
          </div>
        )}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
