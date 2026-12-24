import React from "react";
const fmt = (n) => (n ? n.toLocaleString("ru-RU") : "—");
export default function AI({
  rows,
  prev,
  project,
  person,
  days,
  sum,
  duration,
}) {
  const before = prev?.filter(
    (x) =>
      (!person || x.User === person) && (!project || x.Project === project),
  );
  const prior = sum(before || []),
    delta = prior ? Math.round(100 * (sum(rows) / prior - 1)) : null;
  const values = rows.filter(
    (r) =>
      r.Model || r.Category === "ai coding" || r.TokenEvents || r.AIChanges,
  );
  const models = new Map();
  for (const r of values) {
    const name = r.Model || "Без модели";
    if (!models.has(name)) models.set(name, []);
    models.get(name).push(r);
  }
  return (
    <>
      <p>
        {before?.length
          ? "Предыдущие " +
            days +
            " полных дней · " +
            duration(prior) +
            (delta !== null
              ? " · изменение " + (delta > 0 ? "+" : "") + delta + "%"
              : "")
          : "Недостаточно данных для сравнения с прошлым периодом"}
      </p>
      <section>
        <div className="row">
          <h2>Использование ИИ</h2>
          <small>
            События с токенами · {sum(values, "TokenEvents")} из{" "}
            {sum(values, "Events")}
          </small>
        </div>
        {!values.length ? (
          <p>Клиенты не передали данные ИИ за этот период.</p>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Модель",
                    "Время ИИ",
                    "Вход",
                    "Выход",
                    "Кэш",
                    "Изменения строк ИИ",
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...models.entries()]
                  .sort(
                    (a, b) =>
                      sum(b[1], "InputTokens") - sum(a[1], "InputTokens"),
                  )
                  .map(([m, rs]) => (
                    <tr key={m}>
                      <td>{m}</td>
                      <td>
                        {duration(
                          sum(rs.filter((x) => x.Category === "ai coding")),
                        )}
                      </td>
                      {[
                        "InputTokens",
                        "OutputTokens",
                        "CachedTokens",
                        "AIChanges",
                      ].map((k) => (
                        <td key={k}>{fmt(sum(rs, k))}</td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          Изменения строк по данным клиентов · ИИ {fmt(sum(rows, "AIChanges"))}{" "}
          · человек {fmt(sum(rows, "HumanChanges"))}. Прочерк означает, что нет
          ненулевых значений. Токены кэша показаны отдельно и могут входить во
          входные.
        </p>
      </section>
    </>
  );
}
