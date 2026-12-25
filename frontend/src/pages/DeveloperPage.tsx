import { lazy, Suspense } from "react";
import { Link, Navigate, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const Report = lazy(() =>
  import("../features/report/Report").then((module) => ({
    default: module.Report,
  })),
);

export function DeveloperPage() {
  const { username } = useParams();
  const person = username ? decodeURIComponent(username) : "";
  if (!person) return <Navigate to="/developers" replace />;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Button variant="outline" asChild>
          <Link to="/developers">
            <ArrowLeft />
            Все разработчики
          </Link>
        </Button>
      </div>
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <Report team={0} own scope="all" title={person} personLock={person} />
      </Suspense>
    </>
  );
}
