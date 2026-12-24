import React, { useState } from "react";
export const roles = {
  member: "Участник",
  lead: "Руководитель",
  viewer: "Наблюдатель",
};
const actions = {
  share: "Открыт доступ руководителям",
  unshare: "Доступ руководителям закрыт",
  privacy: "Обновлён список проектов",
  invite: "Приглашение",
  remove: "Удаление или выход",
  accept: "Вступление",
  org: "Организация",
};
export function Access({ team: t, act, own }) {
  const [scope, set] = useState(t.joined ? t.projects : "");
  const view = t.role === "viewer";
  return (
    <details open={!t.joined}>
      <summary>{t.joined ? "Настройки доступа" : "Условия участия"}</summary>
      <p>
        Ваша роль · {own ? "Владелец" : roles[t.role]}.{" "}
        {view
          ? "Вы увидите отчёты только тех участников, которые дали доступ. Ваша активность не передаётся."
          : "Владелец видит статистику выбранных проектов. Наблюдателям и руководителям она доступна только после отдельного разрешения."}
      </p>
      {!view && (
        <>
          <label>
            Проекты через запятую, без пробелов между названиями. Звёздочка
            открывает все проекты, включая будущие.
            <input
              value={scope}
              maxLength={120}
              onChange={(e) => set(e.target.value)}
              placeholder="project-one,project-two"
            />
          </label>
          {t.joined && (
            <button
              className="light"
              onClick={() => act(t.delegated_at ? "unshare" : "share")}
            >
              {t.delegated_at
                ? "Отозвать доступ у руководителей и наблюдателей"
                : "Разрешить руководителям и наблюдателям доступ с этого момента"}
            </button>
          )}
        </>
      )}
      <button
        disabled={!view && !scope.trim()}
        onClick={() => act(t.joined ? "privacy" : "accept", view ? "*" : scope)}
      >
        {t.joined ? "Сохранить выбор" : "Принять условия и вступить"}
      </button>
    </details>
  );
}
export function History({ team: t, act }) {
  return (
    <details>
      <summary>Организация и журнал действий</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          act("org", e.currentTarget.elements.org.value);
        }}
      >
        <input
          aria-label="Организация"
          defaultValue={t.organization}
          name="org"
          required
          maxLength={64}
        />
        <button>Сменить организацию</button>
      </form>
      {(t.history || []).map((h) => (
        <p key={h.id}>
          {new Date(h.created).toLocaleString("ru")} · {h.actor} ·{" "}
          {actions[h.action] || h.action} · {h.target}
        </p>
      ))}
    </details>
  );
}
