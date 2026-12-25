import { lazy, Suspense } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router";
import { NameForm } from "../components/NameForm";
import { Alert, Card } from "../components/ui";
import { refreshMe, useMe, useTeamMutation } from "../api/queries";

const Report = lazy(() =>
  import("../features/report/Report").then((module) => ({
    default: module.Report,
  })),
);

export function HomePage() {
  const me = useMe();
  const navigate = useNavigate();
  const client = useQueryClient();
  const create = useTeamMutation();

  if (!me.data) return null;
  if (me.data.teams[0]) {
    return <Navigate to={"/teams/" + me.data.teams[0].id} replace />;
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
          disabled={create.isPending}
          onSubmit={async (value) => {
            try {
              await create.mutateAsync({
                action: "create",
                value,
                team: 0,
                role: "lead",
              });
              const next = await refreshMe(client);
              const created = next.teams.find(
                (team) => team.name === value && team.owner === next.user,
              );
              if (created) navigate("/teams/" + created.id);
            } catch {
              // The mutation error is shown below.
            }
          }}
        />
      </div>
      {create.error && <Alert>{create.error.message}</Alert>}
      <Card>
        <h2 className="text-[20px]">Мои данные</h2>
        <p className="text-muted">
          Пока нет команды, видна только ваша активность. Создайте команду,
          чтобы стать её руководителем и пригласить коллег по логину Wakapi.
        </p>
      </Card>
      <Suspense fallback={<p>Загрузка…</p>}>
        <Report team={0} own={false} />
      </Suspense>
    </>
  );
}
