import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { Team } from "../../api/types";
import { Button, Input } from "../../components/ui";
import {
  orgSchema,
  privacySchema,
  type OrgValues,
  type PrivacyValues,
} from "../../forms/schemas";

export const roles = {
  member: "Участник",
  lead: "Руководитель",
};

const actions: Record<string, string> = {
  privacy: "Обновлён список проектов",
  invite: "Приглашение",
  remove: "Удаление или выход",
  accept: "Вступление",
  org: "Организация",
};

export function Access({
  team,
  onAction,
}: {
  team: Team;
  onAction: (action: string, value?: string) => Promise<void>;
}) {
  const form = useForm<PrivacyValues>({
    resolver: zodResolver(privacySchema),
    defaultValues: { scope: team.joined ? team.projects : "" },
  });
  return (
    <details className="mb-3.5 border-b border-[#e3e6f1] py-3.5" open={!team.joined}>
      <summary className="cursor-pointer font-semibold text-brand">
        {team.joined ? "Настройки доступа" : "Условия участия"}
      </summary>
      <p className="text-muted">
        Ваша роль · {roles[team.role]}. Руководители видят статистику выбранных
        проектов с момента вступления. Участник видит только свои данные.
      </p>
      <label className="mt-3 block">
        Проекты через запятую, без пробелов между названиями. Звёздочка
        открывает все проекты, включая будущие.
        <Input
          className="mt-3 block w-full"
          placeholder="project-one,project-two"
          maxLength={120}
          {...form.register("scope")}
        />
      </label>
      <Button
        className="my-1.5 mr-2"
        disabled={!form.watch("scope").trim()}
        onClick={form.handleSubmit(({ scope }) =>
          onAction(team.joined ? "privacy" : "accept", scope),
        )}
      >
        {team.joined ? "Сохранить выбор" : "Принять условия и вступить"}
      </Button>
    </details>
  );
}

export function History({
  team,
  onAction,
}: {
  team: Team;
  onAction: (action: string, value?: string) => Promise<void>;
}) {
  const form = useForm<OrgValues>({
    resolver: zodResolver(orgSchema),
    defaultValues: { org: team.organization },
  });
  return (
    <details className="mb-3.5 border-b border-[#e3e6f1] py-3.5">
      <summary className="cursor-pointer font-semibold text-brand">
        Организация и журнал действий
      </summary>
      <form
        className="my-3 flex flex-wrap items-center gap-3"
        onSubmit={form.handleSubmit(({ org }) => onAction("org", org))}
      >
        <Input
          aria-label="Организация"
          maxLength={64}
          {...form.register("org")}
        />
        <Button>Сменить организацию</Button>
      </form>
      {(team.history || []).map((item) => (
        <p key={item.id} className="text-muted">
          {new Date(item.created).toLocaleString("ru")} · {item.actor} ·{" "}
          {actions[item.action] || item.action} · {item.target}
        </p>
      ))}
    </details>
  );
}
