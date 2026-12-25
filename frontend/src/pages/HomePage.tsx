import { lazy, Suspense } from "react";
import { useMe } from "../api/queries";
import { Skeleton } from "@/components/ui/skeleton";

const Report = lazy(() =>
  import("../features/report/Report").then((module) => ({
    default: module.Report,
  })),
);

export function HomePage() {
  const me = useMe();
  if (!me.data) return null;

  return (
    <Suspense fallback={<Skeleton className="h-40 w-full" />}>
      <Report team={0} own={false} title="Моя статистика" />
    </Suspense>
  );
}
