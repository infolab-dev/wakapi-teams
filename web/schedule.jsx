import React, { useState } from "react";
export default function Schedule({ t, api, refresh }) {
  const [token, set] = useState(""),
    [err, error] = useState(""),
    [summary, show] = useState("");
  async function run(action, days) {
    try {
      error("");
      const result = await api("integration", { team: t.id, action, days });
      set(result.token);
      await refresh();
    } catch (e) {
      error(e.message);
    }
  }
  async function open(x) {
    try {
      const d = await api(
        "report?team=" + t.id + "&days=" + x.days + "&ending=" + x.ending,
      );
      const total = d.rows.reduce((s, r) => s + r.Seconds, 0);
      const ai = d.rows.reduce(
        (s, r) => s + (r.Category === "ai coding" ? r.Seconds : 0),
        0,
      );
      show(
        x.ending +
          " · " +
          x.days +
          " дн. · " +
          (total / 3600).toFixed(2) +
          " ч · с ИИ " +
          (ai / 3600).toFixed(2) +
          " ч · активных участников " +
          new Set(d.rows.map((x) => x.User)).size,
      );
    } catch (e) {
      error(e.message);
    }
  }
  return (
    <details>
      <summary>Расписание и доступ к API</summary>
      <p>
        Сводки за полные периоды доступны только здесь. Данные пересчитываются с
        текущими разрешениями. Дата — начало следующего периода по UTC+7.
      </p>
      <select
        value={t.cadence || 0}
        aria-label="Расписание"
        onChange={(e) => run("schedule", Number(e.target.value))}
      >
        <option value="0">Отключено</option>
        <option value="1">Каждый день</option>
        <option value="7">Каждый понедельник</option>
      </select>
      <nav>
        {t.editions?.map((x) => (
          <button
            className="light"
            key={x.ending + x.days}
            onClick={() => open(x)}
          >
            {x.ending} · {x.days} дн.
          </button>
        ))}
      </nav>
      {summary && <p>{summary}</p>}
      <p>
        Токен открывает доступ к отчётам этой команды от имени владельца на 30
        дней. Храните его как пароль. Новый токен заменяет предыдущий.
      </p>
      {t.expires && (
        <p>
          Действует до {new Date(t.expires).toLocaleDateString("ru-RU")}{" "}
          <button className="danger" onClick={() => run("revoke")}>
            Отозвать
          </button>
        </p>
      )}
      <button
        onClick={() =>
          confirm("Создать токен для чтения статистики команды?") &&
          run("issue")
        }
      >
        Создать токен
      </button>
      {token && (
        <p>
          <input
            readOnly
            value={token}
            aria-label="Токен"
            onFocus={(e) => e.target.select()}
          />{" "}
          <button className="light" onClick={() => set("")}>
            Скрыть
          </button>
        </p>
      )}
      {err && <p role="alert">{err}</p>}
    </details>
  );
}
