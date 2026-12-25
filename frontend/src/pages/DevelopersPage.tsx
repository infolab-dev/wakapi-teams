import { Link } from "react-router";
import { useDevelopers } from "../api/queries";
import { duration } from "../lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";

function initials(name: string) {
  return name.slice(0, 2).toUpperCase();
}

export function DevelopersPage() {
  const developers = useDevelopers(true);

  return (
    <>
      <h1 className="mb-2 text-3xl font-medium tracking-tight max-[600px]:text-2xl">
        Разработчики
      </h1>
      <p className="mb-5 text-sm text-muted-foreground">
        Все пользователи Wakapi. Часы и доля ИИ считаются за текущую неделю.
      </p>
      {developers.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <p className="text-sm text-muted-foreground">Загрузка…</p>
        </div>
      ) : developers.error ? (
        <Alert variant="destructive">
          <AlertDescription>{developers.error.message}</AlertDescription>
        </Alert>
      ) : !developers.data?.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Нет разработчиков</CardTitle>
            <CardDescription>
              В Wakapi пока нет событий. Проверьте подключение к источнику.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ItemGroup className="gap-2">
          {developers.data.map((developer) => (
            <Item key={developer.username} variant="outline" asChild>
              <Link to={"/developers/" + encodeURIComponent(developer.username)}>
                <ItemMedia>
                  <Avatar size="lg">
                    <AvatarImage
                      src={
                        "/api/avatar?user=" +
                        encodeURIComponent(developer.username)
                      }
                      alt=""
                    />
                    <AvatarFallback>{initials(developer.username)}</AvatarFallback>
                  </Avatar>
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{developer.username}</ItemTitle>
                  <ItemDescription>
                    {duration(developer.seconds)} на этой неделе
                  </ItemDescription>
                </ItemContent>
                <ItemActions className="ml-auto text-sm text-muted-foreground">
                  <span>
                    ИИ{" "}
                    {developer.aiShare === null ? "—" : developer.aiShare + "%"}
                  </span>
                </ItemActions>
              </Link>
            </Item>
          ))}
        </ItemGroup>
      )}
    </>
  );
}
