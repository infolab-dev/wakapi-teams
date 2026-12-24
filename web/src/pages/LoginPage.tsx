import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Navigate } from "react-router";
import { Brand } from "../components/Brand";
import { Alert, Button, Input } from "../components/ui";
import { useLogin, useMe } from "../api/queries";
import { loginSchema, type LoginValues } from "../forms/schemas";

export function LoginPage() {
  const me = useMe();
  const login = useLogin();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { key: "" },
  });
  if (me.data) return <Navigate to="/" replace />;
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
          Используйте API-ключ своего аккаунта Wakapi. Он нужен только для входа
          и не сохраняется в Teams.
        </p>
        <form
          className="my-[26px] flex flex-wrap items-center gap-3"
          onSubmit={form.handleSubmit(({ key }) => login.mutate(key))}
        >
          <Input
            aria-label="API-ключ Wakapi"
            type="password"
            autoComplete="off"
            placeholder="API-ключ Wakapi"
            maxLength={512}
            {...form.register("key")}
          />
          <Button disabled={form.formState.isSubmitting || login.isPending}>
            Войти
          </Button>
        </form>
        {form.formState.errors.key && (
          <Alert>{form.formState.errors.key.message}</Alert>
        )}
        {login.error && <Alert>{login.error.message}</Alert>}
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
