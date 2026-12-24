import { useState } from "react";
import { ApiError } from "../../api/client";
import { Alert, Button, Select } from "../../components/ui";
import { useGitSources, useGitStats } from "../../api/queries";
import type { ReportDays } from "../../lib/days";

const names: Record<string, string> = {
  github: "GitHub",
  gitlab: "GitLab",
  bitbucket: "Bitbucket Cloud",
  gitea: "Gitea",
};

const messages: Record<string, string> = {
  config: "Проверьте конфигурацию источников Git на сервере.",
  access: "Провайдер отклонил доступ. Проверьте токен и права чтения.",
  missing: "Репозиторий не найден. Проверьте путь и права.",
  rate: "Лимит запросов провайдера исчерпан. Повторите позже.",
  upstream:
    "Не удалось получить данные. Проверьте доступность сервера и его сертификат.",
};

function gitMessage(error: unknown) {
  if (error instanceof ApiError) {
    return (
      messages[error.code || ""] ||
      (error.status === 401 ? "Войдите заново." : messages.upstream)
    );
  }
  return messages.upstream;
}

export function Git({ team, days }: { team: number; days: ReportDays }) {
  const [source, setSource] = useState("");
  const sources = useGitSources(team);
  const choices = sources.data || [];
  const selected = source || choices[0]?.ID || "";
  const current = choices.find((item) => item.ID === selected);
  const stats = useGitStats(team, days, selected);

  return (
    <details className="git mb-3.5 border-b border-[#e3e6f1] py-3.5">
      <summary className="cursor-pointer font-semibold text-brand">
        Репозитории Git · {days} дней
      </summary>
      {current && (
        <>
          <p className="text-muted">
            Команда №{team}. Период совпадает с отчётом. Фильтры участника и
            проекта не применяются.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Select
              aria-label="Репозиторий Git"
              disabled={stats.isFetching}
              value={selected}
              onChange={(event) => setSource(event.target.value)}
            >
              {choices.map((item) => (
                <option value={item.ID} key={item.ID}>
                  {names[item.Provider]} · {item.Host} / {item.Repo} ({item.ID})
                </option>
              ))}
            </Select>
            <Button
              disabled={stats.isFetching}
              onClick={() => stats.refetch()}
            >
              {stats.isFetching ? "Загрузка…" : "Запросить данные Git"}
            </Button>
          </div>
        </>
      )}
      {!current && !sources.isPending && !sources.error && (
        <p>
          Для этой команды пока нет репозиториев. Укажите номер команды {team} в
          конфигурации GIT_SOURCES на сервере.
        </p>
      )}
      {(stats.error || sources.error) && (
        <Alert>
          {sources.error ? messages.config : gitMessage(stats.error)}
        </Alert>
      )}
      {stats.data && current && !stats.error && (
        <section className="mt-4">
          <h2 className="text-[20px]">{current.Repo}</h2>
          <div className="grid grid-cols-2 gap-4 max-[780px]:grid-cols-1">
            <div>
              Коммиты · <b>{stats.data.Commits}</b>
            </div>
            <div>
              Создано PR/MR · <b>{stats.data.Opened}</b> Из них слито ·{" "}
              <b>{stats.data.Merged}</b>
            </div>
            <div>
              До слияния ·{" "}
              <b>
                {stats.data.MergeSample
                  ? stats.data.MeanMergeHours.toFixed(1) + " ч"
                  : "—"}
              </b>{" "}
              ({stats.data.MergeSample} с датой)
            </div>
            <div>
              До первого отклика ·{" "}
              <b>
                {stats.data.Reviewed
                  ? stats.data.MeanReviewHours.toFixed(1) + " ч"
                  : "—"}
              </b>{" "}
              ({stats.data.Reviewed} из {stats.data.Sample})
            </div>
          </div>
          <p>
            Среднее по доступным данным. Для пяти последних запросов учитывается{" "}
            {current.Provider === "gitlab"
              ? "первый сторонний комментарий"
              : current.Provider === "bitbucket"
                ? "первый сторонний комментарий, запрос изменений или одобрение"
                : "первое стороннее ревью"}
            .
          </p>
          {stats.data.Truncated && (
            <strong>Частичные данные. Достигнут предел страницы API.</strong>
          )}
        </section>
      )}
    </details>
  );
}
