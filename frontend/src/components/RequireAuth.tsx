import { Navigate, Outlet } from "react-router";
import { isUnauthorized, useMe } from "../api/queries";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

export function Loading() {
  return (
    <main className="mx-auto my-9 max-w-[1160px] space-y-3 px-6 max-[600px]:my-4 max-[600px]:px-3.5">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full" />
      <p className="text-sm text-muted-foreground">Загрузка…</p>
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
        <Alert variant="destructive">
          <AlertDescription>{me.error.message}</AlertDescription>
        </Alert>
      </main>
    );
  }
  if (!me.data) return <Navigate to="/login" replace />;
  return <Outlet />;
}
