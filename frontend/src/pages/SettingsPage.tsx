import { useState } from "react";
import { useNavigate } from "react-router";
import { useAdminMutation, useAdmins, useLogout, useMe } from "../api/queries";
import { ConfirmAction } from "../components/ConfirmAction";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function SettingsPage() {
  const me = useMe();
  const navigate = useNavigate();
  const logout = useLogout();
  const admins = useAdmins(Boolean(me.data?.admin));
  const change = useAdminMutation();
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");

  if (!me.data) return null;

  async function grant() {
    const name = username.trim();
    if (!name) {
      setError("Введите логин Wakapi");
      return;
    }
    setError("");
    try {
      await change.mutateAsync({ action: "grant", username: name });
      setUsername("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось назначить");
    }
  }

  return (
    <>
      <h1 className="mb-5 text-3xl font-medium tracking-tight max-[600px]:text-2xl">
        Настройки
      </h1>
      <Card>
        <CardHeader>
          <CardTitle>Аккаунт</CardTitle>
          <CardDescription>
            Вход выполнен через Wakapi. Сессия действует до выхода или 12 часов.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <p>
            <span className="text-muted-foreground">Логин: </span>
            {me.data.user}
          </p>
          <p>
            <span className="text-muted-foreground">Роль: </span>
            {me.data.owner
              ? "Владелец установки"
              : me.data.admin
                ? "Администратор"
                : "Пользователь"}
          </p>
          <Button
            variant="outline"
            disabled={logout.isPending}
            onClick={() =>
              logout.mutate(undefined, {
                onSuccess: () => navigate("/login"),
              })
            }
          >
            Выйти
          </Button>
          {logout.error && (
            <Alert variant="destructive">
              <AlertDescription>{logout.error.message}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
      {me.data.admin && (
        <Card className="mt-5">
          <CardHeader>
            <CardTitle>Администраторы</CardTitle>
            <CardDescription>
              Администратор видит всех пользователей, все проекты и все команды.
              Владельца установки снять нельзя.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              className="flex flex-wrap items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                void grant();
              }}
            >
              <div className="min-w-[200px] flex-1 space-y-2">
                <Label htmlFor="admin-username">Логин Wakapi</Label>
                <Input
                  id="admin-username"
                  value={username}
                  autoComplete="off"
                  maxLength={255}
                  onChange={(event) => setUsername(event.target.value)}
                />
              </div>
              <Button disabled={change.isPending}>Назначить</Button>
            </form>
            {(error || change.error || admins.error) && (
              <Alert variant="destructive">
                <AlertDescription>
                  {error ||
                    change.error?.message ||
                    admins.error?.message}
                </AlertDescription>
              </Alert>
            )}
            {admins.data && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Логин</TableHead>
                    <TableHead>Роль</TableHead>
                    <TableHead className="text-right">Действие</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {admins.data.map((item) => (
                    <TableRow key={item.username}>
                      <TableCell>{item.username}</TableCell>
                      <TableCell>
                        <Badge variant={item.owner ? "default" : "secondary"}>
                          {item.owner ? "Владелец" : "Администратор"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {item.owner ? (
                          "—"
                        ) : (
                          <ConfirmAction
                            title="Снять администратора?"
                            description={
                              item.username +
                              " потеряет доступ ко всем данным установки."
                            }
                            confirmLabel="Снять"
                            variant="destructive"
                            disabled={change.isPending}
                            onConfirm={() =>
                              change.mutate({
                                action: "revoke",
                                username: item.username,
                              })
                            }
                          >
                            Снять
                          </ConfirmAction>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
