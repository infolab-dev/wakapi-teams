import { lazy, Suspense, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { NameForm } from "../components/NameForm";
import { Alert, Button } from "../components/ui";
import { Access, History } from "../features/access/Access";
import { Schedule } from "../features/schedule/Schedule";
import { Members } from "../features/team/Members";
import { TeamNav } from "../features/team/TeamNav";
import { refreshMe, useMe, useTeamMutation } from "../api/queries";
import { useUi } from "../store/ui";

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
        <h1 className="text-[30px] tracking-[-0.04em] max-[600px]:text-[25px]">
          Команды
        </h1>
        <NameForm
          label="Название команды"
          button="Создать"
          disabled={mutation.isPending}
          onSubmit={(value) => act("create", value, 0)}
        />
      </div>
      {error && <Alert>{error}</Alert>}
      <TeamNav
        teams={me.data.teams}
        current={team.id}
        overview={me.data.admin}
      />
      {!team.joined ? (
        <section className="my-5 rounded-[17px] border border-line bg-white p-6">
          <h2 className="text-[20px]">Приглашение от {team.owner}</h2>
          <p className="text-muted">
            Руководители увидят логин, время, проекты, редакторы, языки и
            показатели ИИ с момента вступления. Выход закрывает доступ к новым
            запросам. Скачанные CSV остаются у получателя.
          </p>
          <Access key={team.id} team={team} onAction={act} />
          <Button tone="light" onClick={() => act("remove", user)}>
            Отклонить
          </Button>
        </section>
      ) : (
        <>
          <Suspense fallback={<p>Загрузка…</p>}>
            <Report team={team.id} own={lead} views={team.views} />
          </Suspense>
          <section>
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
          <Button
            tone="light"
            onClick={() =>
              confirm("Выйти из команды?") && act("remove", user)
            }
          >
            Выйти из команды
          </Button>
          {lead && (
            <Button
              tone="danger"
              onClick={() =>
                confirm(
                  "Удалить команду и приглашения? Данные Wakapi сохранятся.",
                ) && act("delete")
              }
            >
              Удалить команду
            </Button>
          )}
        </>
      )}
    </>
  );
}
