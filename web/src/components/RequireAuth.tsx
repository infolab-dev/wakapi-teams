import { Navigate, Outlet } from "react-router";
import { isUnauthorized, useMe } from "../api/queries";
import { Alert } from "./ui";

export function Loading() {
  return (
    <main className="mx-auto my-9 max-w-[1160px] px-6 max-[600px]:my-4 max-[600px]:px-3.5">
      Загрузка…
    </main>
  );
}

export function RequireAuth() {
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (me.error && isUnauthorized(me.error)) {
    return <Navigate to="/login" replace />;
  }
  if (me.error) {
    return (
      <main className="mx-auto my-9 max-w-[1160px] px-6">
        <Alert>{me.error.message}</Alert>
      </main>
    );
  }
  if (!me.data) return <Navigate to="/login" replace />;
  return <Outlet />;
}
