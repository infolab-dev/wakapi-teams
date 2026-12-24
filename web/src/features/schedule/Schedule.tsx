import { useState } from "react";
import type { Team } from "../../api/types";
import { Alert, Button, Input, Select } from "../../components/ui";
import { fetchReport, useIntegrationMutation } from "../../api/queries";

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
    <details className="mb-3.5 border-b border-[#e3e6f1] py-3.5">
      <summary className="cursor-pointer font-semibold text-brand">
        Расписание и доступ к API
      </summary>
      <p className="text-muted">
        Сводки за полные периоды доступны только здесь. Данные пересчитываются с
        текущими разрешениями. Дата — начало следующего периода по UTC+7.
      </p>
      <Select
        value={team.cadence || 0}
        aria-label="Расписание"
        disabled={integration.isPending}
        onChange={(event) => run("schedule", Number(event.target.value))}
      >
        <option value="0">Отключено</option>
        <option value="1">Каждый день</option>
        <option value="7">Каждый понедельник</option>
      </Select>
      <nav className="my-3 flex flex-wrap gap-3">
        {team.editions?.map((edition) => (
          <Button
            tone="light"
            key={edition.ending + edition.days}
            onClick={() => open(edition)}
          >
            {edition.ending} · {edition.days} дн.
          </Button>
        ))}
      </nav>
      {summary && <p>{summary}</p>}
      <p className="text-muted">
        Токен открывает доступ к отчётам этой команды от имени владельца на 30
        дней. Храните его как пароль. Новый токен заменяет предыдущий.
      </p>
      {team.expires && (
        <p>
          Действует до {new Date(team.expires).toLocaleDateString("ru-RU")}{" "}
          <Button tone="danger" onClick={() => run("revoke")}>
            Отозвать
          </Button>
        </p>
      )}
      <Button
        onClick={() =>
          confirm("Создать токен для чтения статистики команды?") && run("issue")
        }
      >
        Создать токен
      </Button>
      {token && (
        <p>
          <Input
            readOnly
            value={token}
            aria-label="Токен"
            onFocus={(event) => event.target.select()}
          />{" "}
          <Button tone="light" onClick={() => setToken("")}>
            Скрыть
          </Button>
        </p>
      )}
      {error && <Alert>{error}</Alert>}
    </details>
  );
}
