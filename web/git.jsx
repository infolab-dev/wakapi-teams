import React, { useState } from "react";
export function Git({ api, team, days }) {
  const [s, set] = useState(null);
  return (
    <details>
      <summary>Публичный репозиторий · {days} дней</summary>
      <p>
        Отдельная сводка для репозитория установки. Фильтры участника и проекта
        к ней не применяются.
      </p>
      <button
        disabled={s === "loading"}
        onClick={() => {
          set("loading");
          api("git?team=" + team + "&days=" + days)
            .then(set)
            .catch(() => set("error"));
        }}
      >
        {s === "loading" ? "Загрузка…" : "Запросить данные Git"}
      </button>
      {s === "error" && (
        <p role="alert">Репозиторий не настроен или API недоступен.</p>
      )}
      {s?.Repo && (
        <section>
          <b>{s.Repo}</b>
          <p>
            Коммиты · {s.Commits}　 Открыто PR/MR · {s.Opened}　 Из них слито ·{" "}
            {s.Merged}
          </p>
          <p>
            Среднее время до слияния ·{" "}
            {s.Merged ? s.MeanMergeHours.toFixed(1) + " ч" : "—"}　 До первого
            внешнего ревью или комментария GitLab ·{" "}
            {s.Reviewed ? s.MeanReviewHours.toFixed(1) + " ч" : "—"} (
            {s.Reviewed} из {s.Sample})
          </p>
          <small>
            Проверяются до пяти новых PR/MR.{" "}
            {s.Truncated ? "Достигнут предел в 100 записей." : ""}
          </small>
        </section>
      )}
    </details>
  );
}
