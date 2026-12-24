import React, { useState } from "react";
export default function Views({
  team,
  items,
  person,
  project,
  days,
  api,
  period,
  choose,
  pick,
  total,
  duration,
}) {
  const [views, set] = useState(items || []),
    [name, title] = useState(""),
    [hours, goal] = useState(0),
    [err, error] = useState("");
  async function save(remove) {
    const v = { team, name: name.trim(), person, project, days, hours, remove };
    try {
      await api("dashboard", v);
      const next = views.filter((x) => x.name !== v.name);
      if (!remove) next.push(v);
      set(next);
      error("");
      if (remove) {
        title("");
        goal(0);
      }
    } catch (e) {
      error(e.message);
    }
  }
  function apply(v) {
    title(v.name);
    goal(v.hours);
    period(v.days);
    choose(v.person);
    pick(v.project);
  }
  return (
    <>
      <details>
        <summary>Мои отчёты и цели · {views.length}</summary>
        <nav>
          {views.map((v) => (
            <button className="light" key={v.name} onClick={() => apply(v)}>
              {v.name} · {v.days} д.
            </button>
          ))}
        </nav>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(false);
          }}
        >
          <input
            aria-label="Название отчёта"
            required
            maxLength="40"
            placeholder="Название отчёта"
            value={name}
            onChange={(e) => title(e.target.value)}
          />
          <label>
            Цель, ч{" "}
            <input
              type="number"
              min="0"
              max="100000"
              value={hours}
              onChange={(e) => goal(Number(e.target.value))}
            />
          </label>
          <button disabled={!name.trim()}>Сохранить фильтры</button>
          {views.some((x) => x.name === name) && (
            <button className="danger" type="button" onClick={() => save(true)}>
              Удалить отчёт
            </button>
          )}
        </form>
        <small>
          Личная подборка по текущим фильтрам. Ноль отключает цель. Повторное
          сохранение по имени обновляет отчёт.
        </small>
        {err && <p role="alert">{err}</p>}
      </details>
      {hours > 0 && total != null && (
        <section>
          <b>
            Цель за {days} дней · {duration(total)} из {hours} ч
          </b>
          <progress value={total} max={hours * 3600} />
          {Math.round(total / 36 / hours)}%
        </section>
      )}
    </>
  );
}
