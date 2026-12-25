import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate } from "react-router";
import { Brand } from "../components/Brand";
import { Alert, Button, Input } from "../components/ui";
import { useLogin, useMe } from "../api/queries";
import { ApiError } from "../api/client";
import {
  keyLoginSchema,
  passwordLoginSchema,
  type KeyLoginValues,
  type PasswordLoginValues,
} from "../forms/schemas";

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
    <div className="grid min-h-dvh place-items-center bg-[radial-gradient(ellipse_at_top,#e2e2ff,transparent_70%)]">
      <section className="w-[min(450px,92vw)] rounded-[17px] border border-line bg-white p-9 shadow-[0_20px_60px_#30385f12] max-[600px]:p-[18px]">
        <div className="mb-[34px]">
          <Brand />
        </div>
        <h1 className="text-[30px] leading-[1.18] tracking-[-0.04em] max-[600px]:text-[25px]">
          Вход в команду
        </h1>
        <p className="text-muted">
          Войдите логином и паролем Wakapi или API-ключом. Эти данные нужны
          только для входа и не сохраняются в Teams.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button
            type="button"
            tone={mode === "password" ? "primary" : "light"}
            onClick={() => setMode("password")}
          >
            Логин и пароль
          </Button>
          <Button
            type="button"
            tone={mode === "key" ? "primary" : "light"}
            onClick={() => setMode("key")}
          >
            API-ключ
          </Button>
        </div>
        {mode === "password" ? (
          <form
            className="my-[26px] grid gap-3"
            onSubmit={passwordForm.handleSubmit((values) =>
              login.mutate(values),
            )}
          >
            <Input
              aria-label="Логин Wakapi"
              autoComplete="username"
              placeholder="Логин Wakapi"
              maxLength={255}
              {...passwordForm.register("username")}
            />
            <Input
              aria-label="Пароль Wakapi"
              type="password"
              autoComplete="current-password"
              placeholder="Пароль Wakapi"
              maxLength={512}
              {...passwordForm.register("password")}
            />
            <Button disabled={passwordForm.formState.isSubmitting || pending}>
              Войти
            </Button>
            {passwordForm.formState.errors.username && (
              <Alert>{passwordForm.formState.errors.username.message}</Alert>
            )}
            {passwordForm.formState.errors.password && (
              <Alert>{passwordForm.formState.errors.password.message}</Alert>
            )}
          </form>
        ) : (
          <form
            className="my-[26px] grid gap-3"
            onSubmit={keyForm.handleSubmit(({ key }) => login.mutate({ key }))}
          >
            <Input
              aria-label="API-ключ Wakapi"
              type="password"
              autoComplete="off"
              placeholder="API-ключ Wakapi"
              maxLength={512}
              {...keyForm.register("key")}
            />
            <Button disabled={keyForm.formState.isSubmitting || pending}>
              Войти
            </Button>
            {keyForm.formState.errors.key && (
              <Alert>{keyForm.formState.errors.key.message}</Alert>
            )}
          </form>
        )}
        {login.error && (
          <Alert>
            {login.error instanceof ApiError && login.error.status === 401
              ? "Неверный логин, пароль или API-ключ"
              : login.error.message}
          </Alert>
        )}
        <a
          className="text-brand"
          href="/api/wakapi-settings"
          target="_blank"
          rel="noreferrer"
        >
          Открыть настройки Wakapi ↗
        </a>
      </section>
    </div>
  );
}
