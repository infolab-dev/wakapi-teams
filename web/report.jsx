import Prices from "./prices";
import { Git } from "./git";
import Views from "./views";
import AI from "./ai";
import React, { useEffect, useState } from "react";
export const sum = (rows, k = "Seconds") => rows.reduce((n, r) => n + r[k], 0);
export const duration = (n) =>
  n < 60
    ? n + " с"
    : Math.floor(n / 3600) + " ч " + Math.floor((n % 3600) / 60) + " мин";
const unique = (rows, k) => [...new Set(rows.map((x) => x[k]))].sort();
const group = (rows, k) => {
  const g = new Map();
  for (const row of rows) g.set(row[k], (g.get(row[k]) || 0) + row.Seconds);
  return [...g].sort((a, b) => b[1] - a[1]);
};
function csv(rows) {
  const clean = (x) =>
    '"' +
    String(x)
      .replace(/^([\s]*[=+@-]|[\t\r\n])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  const body = [Object.keys(rows[0]), ...rows.map((x) => Object.values(x))]
    .map((row) => row.map(clean).join(","))
    .join("\r\n");
  const a = document.createElement("a");
  a.download = "wakapi-teams.csv";
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", body], { type: "text/csv" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Bars({ title, rows, field }) {
  const data = group(rows, field),
    total = sum(rows);
  return (
    <section>
      <h2>{title}</h2>
      <div className="bars">
        {data.map(([name, n]) => (
          <div key={name}>
            <div className="row">
              <span>{name}</span>
              <b>{duration(n)}</b>
            </div>
            <progress max={total || 1} value={n} />
          </div>
        ))}
      </div>
    </section>
  );
}
function Days({ rows, days, to }) {
  const points = new Map(group(rows, "Day")),
    max = Math.max(1, ...points.values());
  const start = Date.parse(to) + 7 * 3600000 - (days - 1) * 86400000;
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(start + i * 86400000).toISOString().slice(0, 10),
  );
  return (
    <section>
      <div className="row">
        <h2>Активность по дням</h2>
        <small>UTC+7</small>
      </div>
      <svg
        viewBox="0 0 840 130"
        width="100%"
        role="img"
        aria-label="Активное время по дням"
      >
        {[10, 60, 110].map((y) => (
          <path key={y} d={"M0 " + y + "H840"} stroke="#e6eaf4" />
        ))}
        {dates.map((day, i) => {
          const w = 840 / days,
            n = points.get(day) || 0,
            h = (100 * n) / max;
          return (
            <g key={day}>
              <title>
                {day} · {duration(n)}
              </title>
              <rect
                x={i * w + w * 0.18}
                width={w * 0.64}
                rx={Math.min(5, w * 0.2)}
                y={110 - h}
                height={h || 1}
                fill="#6653df"
              />
              {i % Math.ceil(days / 10) === 0 && (
                <text
                  x={i * w + w / 2}
                  y="128"
                  textAnchor="middle"
                  fontSize="12"
                  fill="#637089"
                >
                  {day.slice(8)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </section>
  );
}
export function Report({ prices, refresh, owner, team, api, own, items }) {
  const [prev, compare] = useState(null);
  const [days, period] = useState(7),
    [person, choose] = useState(""),
    [project, pick] = useState(""),
    [data, set] = useState(),
    [tick, reload] = useState(0);
  useEffect(() => {
    let active = true;
    set(null);
    compare(null);
    api("report?team=" + team + "&days=" + days + "&period=previous")
      .then((d) => active && compare(d.rows))
      .catch(() => active && compare([]));
    api("report?team=" + team + "&days=" + days)
      .then((d) => active && set(d))
      .catch((e) => active && set({ err: e.message }));
    return () => {
      active = false;
    };
  }, [team, days, tick]);
  const list = data?.rows || [],
    rows = list.filter(
      (x) =>
        (!person || x.User === person) && (!project || x.Project === project),
    );
  const coding = sum(
    rows.filter((x) => ["coding", "ai coding"].includes(x.Category)),
  );
  const ai = sum(rows.filter((x) => x.Category === "ai coding"));
  return (
    <>
      <div className="row">
        <h2>{own ? "Обзор команды" : "Моя активность"}</h2>
        <nav>
          <select
            aria-label="Период"
            value={days}
            onChange={(e) => {
              period(+e.target.value);
              pick("");
              choose("");
            }}
          >
            {[7, 14, 30, 90].map((n) => (
              <option key={n} value={n}>
                {n} дней
              </option>
            ))}
          </select>
          {own && (
            <select
              aria-label="Участник"
              value={person}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Все участники</option>
              {person && !data?.users?.includes(person) && (
                <option value={person}>{person}</option>
              )}
              {data?.users?.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          )}
          <select
            aria-label="Проект"
            value={project}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">Все проекты</option>
            {project && !unique(list, "Project").includes(project) && (
              <option value={project}>{project}</option>
            )}
            {unique(list, "Project").map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button className="light" onClick={() => reload(tick + 1)}>
            Обновить
          </button>
          <button disabled={!rows.length} onClick={() => csv(rows)}>
            ↓ CSV
          </button>
        </nav>
      </div>
      {owner && <Git key={days} {...{ api, team, days }} />}
      <Views
        {...{
          team,
          items,
          person,
          project,
          days,
          api,
          period,
          choose,
          pick,
          duration,
        }}
        total={data?.rows ? sum(rows) : null}
      />
      {!data ? (
        <p>Загрузка…</p>
      ) : data.err ? (
        <p role="alert">{data.err}</p>
      ) : !rows.length ? (
        <section>
          За этот период событий нет. Проверьте фильтры и подключение к Wakapi.
        </section>
      ) : (
        <>
          <div className="metrics">
            {[
              ["Активное время", duration(sum(rows))],
              ["Проекты", unique(rows, "Project").length],
              ["Время с ИИ", duration(ai)],
              [
                "Доля ИИ в разработке",
                coding ? Math.round((100 * ai) / coding) + "%" : "—",
              ],
            ].map(([k, v]) => (
              <section key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </section>
            ))}
          </div>
          <AI {...{ rows, prev, project, person, days, sum, duration }} />
          {owner && <Prices {...{ rows, prices, team, api, refresh }} />}
          <Days rows={rows} days={days} to={data.to} />
          <div className="grid">
            {[
              ["User", "Рейтинг по активному времени"],
              ["Project", "Проекты"],
              ["Editor", "Редакторы и агенты"],
              ["Language", "Языки"],
            ].map(([field, title]) => (
              <Bars key={field} {...{ field, title, rows }} />
            ))}
          </div>
          <p>
            Учитываются промежутки до двух минут между событиями одного
            человека. Доля ИИ считается от времени разработки. Это оценка
            активности, не табель рабочего времени.
          </p>
        </>
      )}
    </>
  );
}
