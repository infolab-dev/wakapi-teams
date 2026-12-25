import { lazy, Suspense } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, useNavigate } from "react-router";
import { NameForm } from "../components/NameForm";
import { refreshMe, useMe, useTeamMutation } from "../api/queries";
import { TeamNav } from "../features/team/TeamNav";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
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

export function HomePage() {
  const me = useMe();
  const navigate = useNavigate();
  const client = useQueryClient();
  const create = useTeamMutation();

  if (!me.data) return null;
  if (!me.data.admin && me.data.teams[0]) {
    return <Navigate to={"/teams/" + me.data.teams[0].id} replace />;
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
      {create.error && (
        <Alert variant="destructive" className="mt-4">
          <AlertDescription>{create.error.message}</AlertDescription>
        </Alert>
      )}
      {me.data.admin && <TeamNav teams={me.data.teams} current={0} overview />}
      <Card className="my-5">
        <CardHeader>
          <CardTitle>{me.data.admin ? "Все данные" : "Мои данные"}</CardTitle>
          <CardDescription>
            {me.data.admin
              ? "Администратор видит всех пользователей Wakapi, все проекты и их статистику."
              : "Пока нет команды, видна только ваша активность. Создайте команду, чтобы стать её руководителем и пригласить коллег по логину Wakapi."}
          </CardDescription>
        </CardHeader>
      </Card>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <Report team={0} own={me.data.admin} />
      </Suspense>
    </>
  );
}
