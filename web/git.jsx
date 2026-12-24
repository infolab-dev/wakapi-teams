import React, { useState, useEffect } from "react";
const names = {
  github: "GitHub",
  gitlab: "GitLab",
  bitbucket: "Bitbucket Cloud",
  gitea: "Gitea",
};
const messages = {
  config: "Проверьте конфигурацию источников Git на сервере.",
  access: "Провайдер отклонил доступ. Проверьте токен и права чтения.",
  missing: "Репозиторий не найден. Проверьте путь и права.",
  rate: "Лимит запросов провайдера исчерпан. Повторите позже.",
  upstream:
    "Не удалось получить данные. Проверьте доступность сервера и его сертификат.",
};
export function Git({ api, team, days }) {
  const [sources, setSources] = useState([]),
    [id, select] = useState(""),
    [stats, set] = useState(null),
    [err, error] = useState(""),
    [busy, wait] = useState(true);
  useEffect(() => {
    let live = true;
    api("git?list=1&team=" + team)
      .then((v) => {
        if (live) {
          setSources(v);
          select(v[0]?.ID || "");
        }
      })
      .catch(() => live && error(messages.config))
      .finally(() => live && wait(false));
    return () => {
      live = false;
    };
  }, [team, api]);
  const src = sources.find((x) => x.ID === id);
  async function refresh() {
    wait(true);
    error("");
    set(null);
    try {
      const res = await fetch(
        "/api/git?" + new URLSearchParams({ team, days, source: id }),
      );
      const d = await res.json();
      if (res.ok) set(d);
      else
        error(
          messages[d.error] ||
            (res.status === 401 ? "Войдите заново." : messages.upstream),
        );
    } catch {
      error(messages.upstream);
    } finally {
      wait(false);
    }
  }
  return (
    <details className="git">
      <summary>Репозитории Git · {days} дней</summary>
      {src && (
        <>
          <p>
            Команда №{team}. Период совпадает с отчётом. Фильтры участника и
            проекта не применяются.
          </p>
          <div className="row">
            <select
              aria-label="Репозиторий Git"
              disabled={busy}
              value={id}
              onChange={(e) => {
                select(e.target.value);
                set(null);
                error("");
              }}
            >
              {sources.map((x) => (
                <option value={x.ID} key={x.ID}>
                  {names[x.Provider]} · {x.Host} / {x.Repo} ({x.ID})
                </option>
              ))}
            </select>
            <button disabled={busy} onClick={refresh}>
              {busy ? "Загрузка…" : "Запросить данные Git"}
            </button>
          </div>
        </>
      )}
      {!src && !busy && !err && (
        <p>
          Для этой команды пока нет репозиториев. Укажите номер команды {team} в
          конфигурации GIT_SOURCES на сервере.
        </p>
      )}
      {err && <p role="alert">{err}</p>}
      {stats && (
        <section>
          <h2>{src.Repo}</h2>
          <div className="grid">
            <div>
              Коммиты · <b>{stats.Commits}</b>
            </div>
            <div>
              Создано PR/MR · <b>{stats.Opened}</b>　Из них слито ·{" "}
              <b>{stats.Merged}</b>
            </div>
            <div>
              До слияния ·{" "}
              <b>
                {stats.MergeSample
                  ? stats.MeanMergeHours.toFixed(1) + " ч"
                  : "—"}
              </b>{" "}
              ({stats.MergeSample} с датой)
            </div>
            <div>
              До первого отклика ·{" "}
              <b>
                {stats.Reviewed ? stats.MeanReviewHours.toFixed(1) + " ч" : "—"}
              </b>{" "}
              ({stats.Reviewed} из {stats.Sample})
            </div>
          </div>
          <p>
            Среднее по доступным данным. Для пяти последних запросов учитывается{" "}
            {src.Provider === "gitlab"
              ? "первый сторонний комментарий"
              : src.Provider === "bitbucket"
                ? "первый сторонний комментарий, запрос изменений или одобрение"
                : "первое стороннее ревью"}
            .
          </p>
          {stats.Truncated && (
            <strong>Частичные данные. Достигнут предел страницы API.</strong>
          )}
        </section>
      )}
    </details>
  );
}
