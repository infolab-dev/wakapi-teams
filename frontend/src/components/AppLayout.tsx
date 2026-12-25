import { Outlet, useNavigate } from "react-router";
import { useLogout, useMe } from "../api/queries";
import { Brand } from "./Brand";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export function AppLayout() {
  const me = useMe();
  const navigate = useNavigate();
  const logout = useLogout();

  return (
    <div className="min-h-dvh bg-background">
      <header className="flex flex-wrap items-center gap-3 px-[max(5vw,20px)] py-4 max-[600px]:px-3">
        <div className="mr-auto">
          <Brand />
        </div>
        <span className="text-sm text-muted-foreground">{me.data?.user}</span>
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
      </header>
      <Separator />
      <main className="mx-auto my-8 max-w-[1160px] px-6 max-[600px]:my-4 max-[600px]:px-3.5">
        {logout.error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{logout.error.message}</AlertDescription>
          </Alert>
        )}
        <Outlet />
      </main>
    </div>
  );
}
