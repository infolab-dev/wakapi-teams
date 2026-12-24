import { Outlet, useNavigate } from "react-router";
import { useLogout, useMe } from "../api/queries";
import { Brand } from "./Brand";
import { Alert, Button } from "./ui";

export function AppLayout() {
  const me = useMe();
  const navigate = useNavigate();
  const logout = useLogout();

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 border-b border-[#e6e8f0] bg-white px-[max(5vw,20px)] py-[17px] max-[600px]:p-3 max-[600px]:text-[13px]">
        <div className="mr-auto">
          <Brand />
        </div>
        <span className="text-muted">{me.data?.user}</span>
        <Button
          tone="light"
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
      <main className="mx-auto my-9 max-w-[1160px] px-6 max-[600px]:my-4 max-[600px]:px-3.5">
        {logout.error && <Alert>{logout.error.message}</Alert>}
        <Outlet />
      </main>
    </>
  );
}
