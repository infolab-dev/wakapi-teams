import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { Team } from "../../api/types";
import {
  orgSchema,
  privacySchema,
  type OrgValues,
  type PrivacyValues,
} from "../../forms/schemas";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
    <Collapsible defaultOpen={!team.joined} className="rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
      <CollapsibleTrigger className="cursor-pointer text-sm font-medium">
        {team.joined ? "Настройки доступа" : "Условия участия"}
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-3">
        <p className="text-sm text-muted-foreground">
          Ваша роль · {roles[team.role]}. Руководители видят статистику выбранных
          проектов с момента вступления. Участник видит только свои данные.
        </p>
        <div className="mt-3 grid gap-1.5">
          <Label htmlFor={"projects-" + team.id}>
            Проекты через запятую, без пробелов между названиями. Звёздочка
            открывает все проекты, включая будущие.
          </Label>
          <Input
            id={"projects-" + team.id}
            placeholder="project-one,project-two"
            maxLength={120}
            {...form.register("scope")}
          />
        </div>
        <Button
          className="mt-3"
          disabled={!form.watch("scope").trim()}
          onClick={form.handleSubmit(({ scope }) =>
            onAction(team.joined ? "privacy" : "accept", scope),
          )}
        >
          {team.joined ? "Сохранить выбор" : "Принять условия и вступить"}
        </Button>
      </CollapsibleContent>
    </Collapsible>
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
    <Collapsible className="rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
      <CollapsibleTrigger className="cursor-pointer text-sm font-medium">
        Организация и журнал действий
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-3">
        <form
          className="mb-3 flex flex-wrap items-center gap-2"
          onSubmit={form.handleSubmit(({ org }) => onAction("org", org))}
        >
          <Input
            aria-label="Организация"
            maxLength={64}
            className="max-w-xs"
            {...form.register("org")}
          />
          <Button>Сменить организацию</Button>
        </form>
        {(team.history || []).map((item) => (
          <p key={item.id} className="text-sm text-muted-foreground">
            {new Date(item.created).toLocaleString("ru")} · {item.actor} ·{" "}
            {actions[item.action] || item.action} · {item.target}
          </p>
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}
