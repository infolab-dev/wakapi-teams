import React, { useState } from "react";
import { estimate } from "./estimate.mjs";
export default function Prices({ rows, prices, team, api, refresh }) {
  const [err, error] = useState("");
  const models = [...new Set(rows.map((x) => x.Model).filter(Boolean))];
  async function apply(d) {
    try {
      await api("price", { team, ...d });
      error("");
      await refresh();
    } catch (e) {
      error(e.message);
    }
  }
  const { cost, priced, events } = estimate(rows, prices);
  return (
    <section>
      <div className="row">
        <h2>Оценка расходов на ИИ</h2>
        <b>{priced ? "$" + cost.toFixed(4) : "Нет подходящих тарифов"}</b>
      </div>
      <p>
        С тарифом · {priced} из {events} событий с токенами. Кэш вычитается из
        входных токенов. Расчёт по указанным ценам может отличаться от счёта
        провайдера.
      </p>
      <details>
        <summary>Цены в USD за миллион токенов</summary>
        {prices.map((p) => (
          <div className="person" key={p.model + p.effective}>
            <span>
              {p.model} с {p.effective} · вход {p.input} / выход {p.output} /
              кэш {p.cached}
            </span>
            <button
              className="danger"
              onClick={() =>
                confirm("Удалить тариф?") && apply({ ...p, remove: true })
              }
            >
              Удалить
            </button>
          </div>
        ))}
        {models.length > 0 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              let d = Object.fromEntries(new FormData(e.currentTarget));
              for (const k of ["input", "output", "cached"])
                d[k] = Number(d[k]);
              apply(d);
            }}
          >
            <select aria-label="Модель" name="model">
              {models.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <label>
              Действует с<input type="date" name="effective" required />
            </label>
            {["input", "output", "cached"].map((k, i) => (
              <input
                key={k}
                type="number"
                required
                min="0"
                step="any"
                max="1000000"
                name={k}
                placeholder={["Вход", "Выход", "Кэш"][i]}
              />
            ))}
            <button>Сохранить тариф</button>
          </form>
        )}
        {err && <p role="alert">{err}</p>}
      </details>
    </section>
  );
}
