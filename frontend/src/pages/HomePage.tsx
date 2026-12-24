import { useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router";
import { NameForm } from "../components/NameForm";
import { Alert, Card } from "../components/ui";
import { refreshMe, useMe, useTeamMutation } from "../api/queries";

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
        {me.data.admin && (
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
                  role: "member",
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
        )}
      </div>
      {create.error && <Alert>{create.error.message}</Alert>}
      <Card>
        {me.data.admin ? (
          <>
            <h2 className="text-[20px]">Первая команда</h2>
            <p className="text-muted">
              Введите название команды и нажмите «Создать». В отчёте появится
              ваша активность из Wakapi. Для совместной работы пригласите коллег
              по их логинам. Данные коллег станут видны только после их согласия.
            </p>
          </>
        ) : (
          "Приглашений пока нет. Передайте владельцу команды свой логин Wakapi."
        )}
      </Card>
    </>
  );
}
