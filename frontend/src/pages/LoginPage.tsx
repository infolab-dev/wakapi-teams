import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate } from "react-router";
import { Brand } from "../components/Brand";
import { useLogin, useMe } from "../api/queries";
import { ApiError } from "../api/client";
import {
  keyLoginSchema,
  passwordLoginSchema,
  type KeyLoginValues,
  type PasswordLoginValues,
} from "../forms/schemas";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const [mode, setMode] = useState<"password" | "key">("password");
  const passwordForm = useForm<PasswordLoginValues>({
    resolver: zodResolver(passwordLoginSchema),
    defaultValues: { username: "", password: "" },
  });
  const keyForm = useForm<KeyLoginValues>({
    resolver: zodResolver(keyLoginSchema),
    defaultValues: { key: "" },
  });
  if (me.data) return <Navigate to="/" replace />;
  const pending = login.isPending;
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-4">
      <Card className="w-[min(450px,92vw)]">
        <CardHeader>
          <div className="mb-4">
            <Brand />
          </div>
          <CardTitle className="text-2xl">
            <h1>Вход в команду</h1>
          </CardTitle>
          <CardDescription>
            Войдите логином и паролем Wakapi или API-ключом. Эти данные нужны
            только для входа и не сохраняются в Teams.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs
            value={mode}
            onValueChange={(value) => setMode(value as "password" | "key")}
          >
            <TabsList className="w-full">
              <TabsTrigger value="password">Логин и пароль</TabsTrigger>
              <TabsTrigger value="key">API-ключ</TabsTrigger>
            </TabsList>
            <TabsContent value="password">
              <form
                className="mt-4 grid gap-3"
                onSubmit={passwordForm.handleSubmit((values) =>
                  login.mutate(values),
                )}
              >
                <div className="grid gap-1.5">
                  <Label htmlFor="wakapi-username">Логин Wakapi</Label>
                  <Input
                    id="wakapi-username"
                    aria-label="Логин Wakapi"
                    autoComplete="username"
                    placeholder="Логин Wakapi"
                    maxLength={255}
                    {...passwordForm.register("username")}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="wakapi-password">Пароль Wakapi</Label>
                  <Input
                    id="wakapi-password"
                    aria-label="Пароль Wakapi"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Пароль Wakapi"
                    maxLength={512}
                    {...passwordForm.register("password")}
                  />
                </div>
                <Button
                  disabled={passwordForm.formState.isSubmitting || pending}
                >
                  Войти
                </Button>
                {passwordForm.formState.errors.username && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {passwordForm.formState.errors.username.message}
                    </AlertDescription>
                  </Alert>
                )}
                {passwordForm.formState.errors.password && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {passwordForm.formState.errors.password.message}
                    </AlertDescription>
                  </Alert>
                )}
              </form>
            </TabsContent>
            <TabsContent value="key">
              <form
                className="mt-4 grid gap-3"
                onSubmit={keyForm.handleSubmit(({ key }) =>
                  login.mutate({ key }),
                )}
              >
                <div className="grid gap-1.5">
                  <Label htmlFor="wakapi-key">API-ключ Wakapi</Label>
                  <Input
                    id="wakapi-key"
                    aria-label="API-ключ Wakapi"
                    type="password"
                    autoComplete="off"
                    placeholder="API-ключ Wakapi"
                    maxLength={512}
                    {...keyForm.register("key")}
                  />
                </div>
                <Button disabled={keyForm.formState.isSubmitting || pending}>
                  Войти
                </Button>
                {keyForm.formState.errors.key && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {keyForm.formState.errors.key.message}
                    </AlertDescription>
                  </Alert>
                )}
              </form>
            </TabsContent>
          </Tabs>
          {login.error && (
            <Alert variant="destructive" className="mt-4">
              <AlertDescription>
                {login.error instanceof ApiError && login.error.status === 401
                  ? "Неверный логин, пароль или API-ключ"
                  : login.error.message}
              </AlertDescription>
            </Alert>
          )}
          <Button variant="link" className="mt-4 px-0" asChild>
            <a href="/api/wakapi-settings" target="_blank" rel="noreferrer">
              Открыть настройки Wakapi
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
