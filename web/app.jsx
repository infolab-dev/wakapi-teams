import Schedule from "./schedule";
import { Access, History, roles } from "./access";
import { Report } from "./report";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
export async function api(path, body) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!r.ok)
    throw new Error(
      {
        401: "Требуется действующий ключ Wakapi",
        403: "Недостаточно прав",
        409: "Запись уже существует или недоступна",
        502: "Wakapi недоступен",
      }[r.status] || "Не удалось выполнить запрос",
    );
  return r.json();
}
function Brand() {
  return (
    <strong className="brand">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#614de4" />
        <path
          d="M6 12l5 11 5-15 5 15 5-11"
          stroke="white"
          strokeWidth="3"
          fill="none"
          strokeLinejoin="round"
        />
      </svg>
      Wakapi <span>Teams</span>
    </strong>
  );
}
function Field({ label, action, button, secret = false, disabled }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        let f = e.currentTarget;
        action(f.elements.value.value.trim());
        f.reset();
      }}
    >
      <input
        name="value"
        aria-label={label}
        type={secret ? "password" : "text"}
        autoComplete="off"
        placeholder={label}
        required
        maxLength={secret ? 512 : 64}
      />
      <button disabled={disabled}>{button}</button>
    </form>
  );
}
function App() {
  const [role, assign] = useState("member");
  const [me, set] = useState(),
    [err, error] = useState(""),
    [busy, wait] = useState(false),
    [id, select] = useState(0);
  const load = async () => {
    const d = await api("me");
    set(d);
    return d;
  };
  useEffect(() => {
    load().catch(() => set(null));
  }, []);
  async function run(fn) {
    wait(true);
    error("");
    try {
      await fn();
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  const alert = err && <p role="alert">{err}</p>;
  if (me === undefined) return <main>Загрузка…</main>;
  if (!me)
    return (
      <div className="entry">
        <section>
          <Brand />
          <h1>Вход в команду</h1>
          <p>
            Используйте API-ключ своего аккаунта Wakapi. Он нужен только для
            входа и не сохраняется в Teams.
          </p>
          <Field
            label="API-ключ Wakapi"
            button="Войти"
            secret
            disabled={busy}
            action={(key) =>
              run(async () => {
                await api("login", { key });
                await load();
              })
            }
          />
          {alert}
          <a href="/api/wakapi-settings" target="_blank" rel="noreferrer">
            Открыть настройки Wakapi ↗
          </a>
        </section>
      </div>
    );
  const t = me.teams.find((x) => x.id === id) || me.teams[0],
    own = t?.owner === me.user;
  const act = (action, value = "", team = t?.id) =>
    run(async () => {
      await api("team", { action, value, team, role: own ? role : "member" });
      const updated = await load();
      if (action === "create") {
        select(
          updated.teams.find(
            (x) => x.name === value && x.owner === updated.user,
          )?.id || 0,
        );
      }
      if (action === "invite") assign("member");
    });
  return (
    <>
      <header>
        <Brand />
        <span>{me.user}</span>
        <button
          className="light"
          onClick={() =>
            run(async () => {
              await api("logout", {});
              set(null);
            })
          }
        >
          Выйти
        </button>
      </header>
      <main>
        <div className="row">
          <h1>Команды</h1>
          {me.admin && (
            <Field
              label="Название команды"
              button="Создать"
              action={(v) => act("create", v)}
              disabled={busy}
            />
          )}
        </div>
        {alert}
        <nav>
          {me.teams.map((x) => (
            <button
              key={x.id}
              className={x === t ? "" : "light"}
              onClick={() => select(x.id)}
            >
              {x.organization !== "Основная" ? x.organization + " / " : ""}
              {x.name}
              {!x.joined ? " · приглашение" : ""}
            </button>
          ))}
        </nav>
        {!t ? (
          <section>
            {me.admin ? (
              <>
                <h2>Первая команда</h2>
                <p>
                  Введите название команды и нажмите «Создать». В отчёте
                  появится ваша активность из Wakapi. Для совместной работы
                  пригласите коллег по их логинам. Данные коллег станут видны
                  только после их согласия.
                </p>
              </>
            ) : (
              "Приглашений пока нет. Передайте владельцу команды свой логин Wakapi."
            )}
          </section>
        ) : !t.joined ? (
          <section>
            <h2>Приглашение от {t.owner}</h2>
            <p>
              Видны логин, время, проекты, редакторы, языки и показатели ИИ с
              момента вступления. Выход закрывает доступ к новым запросам.
              Скачанные CSV остаются у получателя.
            </p>
            <Access key={t.id} {...{ team: t, act, own }} />
            <button className="light" onClick={() => act("remove", me.user)}>
              Отклонить
            </button>
          </section>
        ) : (
          <>
            <Report
              owner={own}
              prices={t.prices || []}
              refresh={load}
              key={JSON.stringify(t)}
              team={t.id}
              items={t.views}
              api={api}
              own={own || t.role !== "member"}
            />
            <section key={t.id}>
              {t.role !== "viewer" && <Access {...{ team: t, act, own }} />}
              {own && (
                <>
                  <History team={t} act={act} />
                  <Schedule t={t} api={api} refresh={load} />
                </>
              )}
              <div className="row">
                <h2>Участники</h2>
                {own && (
                  <select
                    aria-label="Роль приглашённого"
                    value={role}
                    onChange={(e) => assign(e.target.value)}
                  >
                    {Object.entries(roles).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                )}
                {(own || t.role === "lead") && (
                  <Field
                    label="Логин Wakapi"
                    button="Пригласить"
                    disabled={busy}
                    action={(v) => act("invite", v)}
                  />
                )}
              </div>
              {t.members.map((x) => (
                <div className="person" key={x.user}>
                  <b>{x.user}</b>
                  <span>
                    {x.user === t.owner
                      ? "Владелец"
                      : x.active
                        ? roles[x.role]
                        : "Ожидает ответа"}
                  </span>
                  {own && x.user !== me.user && (
                    <button
                      className="light"
                      onClick={() =>
                        confirm("Закрыть доступ для " + x.user + "?") &&
                        act("remove", x.user)
                      }
                    >
                      {x.active ? "Удалить" : "Отозвать"}
                    </button>
                  )}
                </div>
              ))}
            </section>
            <button
              className="danger"
              onClick={() =>
                confirm(
                  own
                    ? "Удалить команду и приглашения? Данные Wakapi сохранятся."
                    : "Выйти из команды?",
                ) && act(own ? "delete" : "remove", me.user)
              }
            >
              {own ? "Удалить команду" : "Выйти из команды"}
            </button>
          </>
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
