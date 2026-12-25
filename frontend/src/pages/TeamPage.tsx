import { lazy, Suspense, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ConfirmAction } from "../components/ConfirmAction";
import { NameForm } from "../components/NameForm";
import { Access, History } from "../features/access/Access";
import { Schedule } from "../features/schedule/Schedule";
import { Members } from "../features/team/Members";
import { TeamNav } from "../features/team/TeamNav";
import { refreshMe, useMe, useTeamMutation } from "../api/queries";
import { useUi } from "../store/ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const Report = lazy(() =>
  import("../features/report/Report").then((module) => ({
    default: module.Report,
  })),
);

export function TeamPage() {
  const { teamId } = useParams();
  const me = useMe();
  const navigate = useNavigate();
  const client = useQueryClient();
  const inviteRole = useUi((state) => state.inviteRole);
  const setInviteRole = useUi((state) => state.setInviteRole);
  const mutation = useTeamMutation();
  const [error, setError] = useState("");

  if (!me.data) return null;

  const team = me.data.teams.find((item) => item.id === Number(teamId));
  if (!team) return <Navigate to="/" replace />;
  const current = team;
  const lead = me.data.admin || current.role === "lead";
  const user = me.data.user;

  async function act(action: string, value = "", id = current.id) {
    setError("");
    try {
      await mutation.mutateAsync({
        action,
        value,
        team: id,
        role: lead ? inviteRole : "member",
      });
      const updated = await refreshMe(client);
      if (action === "create") {
        const created = updated.teams.find(
          (item) => item.name === value && item.owner === updated.user,
        );
        if (created) navigate("/teams/" + created.id);
      }
      if (action === "invite") setInviteRole("member");
      if (action === "delete" || (action === "remove" && value === user)) {
        navigate("/");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось выполнить запрос");
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-medium tracking-tight max-[600px]:text-2xl">
          Команды
        </h1>
        <NameForm
          label="Название команды"
          button="Создать"
          disabled={mutation.isPending}
          onSubmit={(value) => act("create", value, 0)}
        />
      </div>
      {error && (
        <Alert variant="destructive" className="mt-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <TeamNav
        teams={me.data.teams}
        current={team.id}
        overview={me.data.admin}
      />
      {!team.joined ? (
        <Card className="my-5">
          <CardHeader>
            <CardTitle>Приглашение от {team.owner}</CardTitle>
            <CardDescription>
              Руководители увидят логин, время, проекты, редакторы, языки и
              показатели ИИ с момента вступления. Выход закрывает доступ к новым
              запросам. Скачанные CSV остаются у получателя.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Access key={team.id} team={team} onAction={act} />
            <Button variant="outline" onClick={() => act("remove", user)}>
              Отклонить
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Suspense fallback={<Skeleton className="h-40 w-full" />}>
            <Report team={team.id} own={lead} views={team.views} />
          </Suspense>
          <section className="mt-6 space-y-3">
            <Access team={team} onAction={act} />
            {lead && (
              <>
                <History team={team} onAction={act} />
                <Schedule team={team} />
              </>
            )}
            <Members
              team={team}
              user={user}
              own={lead}
              busy={mutation.isPending}
              onInvite={(value) => act("invite", value)}
              onRemove={(value) => act("remove", value)}
            />
          </section>
          <div className="mt-4 flex flex-wrap gap-2">
            <ConfirmAction
              title="Выйти из команды?"
              description="Доступ к новым запросам закроется. Скачанные CSV останутся у получателя."
              confirmLabel="Выйти"
              onConfirm={() => act("remove", user)}
            >
              Выйти из команды
            </ConfirmAction>
            {lead && (
              <ConfirmAction
                title="Удалить команду?"
                description="Команда и приглашения будут удалены. Данные Wakapi сохранятся."
                confirmLabel="Удалить"
                variant="destructive"
                onConfirm={() => act("delete")}
              >
                Удалить команду
              </ConfirmAction>
            )}
          </div>
        </>
      )}
    </>
  );
}
