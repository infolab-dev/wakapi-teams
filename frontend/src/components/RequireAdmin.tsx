import { Navigate, Outlet } from "react-router";
import { useMe } from "../api/queries";

export function RequireAdmin() {
  const me = useMe();
  if (!me.data) return null;
  if (!me.data.admin) return <Navigate to="/" replace />;
  return <Outlet />;
}
