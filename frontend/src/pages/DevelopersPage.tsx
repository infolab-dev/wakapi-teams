import { lazy, Suspense } from "react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const Report = lazy(() =>
  import("../features/report/Report").then((module) => ({
    default: module.Report,
  })),
);

export function DevelopersPage() {
  return (
    <>
      <Card className="mb-5">
        <CardHeader>
          <CardTitle>Все данные</CardTitle>
          <CardDescription>
            Администратор видит всех пользователей Wakapi, все проекты и их
            статистику.
          </CardDescription>
        </CardHeader>
      </Card>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <Report team={0} own scope="all" title="Разработчики" />
      </Suspense>
    </>
  );
}
