import { Link } from "react-router";
import type { Team } from "../../api/types";
import { Button } from "@/components/ui/button";

export function TeamNav({
  teams,
  current,
  overview,
}: {
  teams: Team[];
  current: number;
  overview?: boolean;
}) {
  return (
    <nav className="my-4 flex max-w-full flex-wrap gap-2">
      {overview && (
        <Button variant={current === 0 ? "default" : "secondary"} asChild>
          <Link to="/">Все данные</Link>
        </Button>
      )}
      {teams.map((item) => (
        <Button
          key={item.id}
          variant={item.id === current ? "default" : "secondary"}
          asChild
        >
          <Link to={"/teams/" + item.id}>
            {(item.organization !== "Основная" ? item.organization + " / " : "") +
              item.name +
              (!item.joined ? " · приглашение" : "")}
          </Link>
        </Button>
      ))}
    </nav>
  );
}
