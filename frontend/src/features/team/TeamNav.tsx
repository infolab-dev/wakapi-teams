import { Link } from "react-router";
import type { Team } from "../../api/types";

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
    <nav className="my-3 mb-[22px] flex max-w-full flex-wrap gap-3">
      {overview && (
        <Link
          to="/"
          className={`rounded-[9px] px-[15px] py-2.5 font-[550] no-underline ${
            current === 0 ? "bg-brand text-white" : "bg-soft text-[#394560]"
          }`}
        >
          Все данные
        </Link>
      )}
      {teams.map((item) => (
        <Link
          key={item.id}
          to={"/teams/" + item.id}
          className={`rounded-[9px] px-[15px] py-2.5 font-[550] no-underline ${
            item.id === current ? "bg-brand text-white" : "bg-soft text-[#394560]"
          }`}
        >
          {(item.organization !== "Основная" ? item.organization + " / " : "") +
            item.name +
            (!item.joined ? " · приглашение" : "")}
        </Link>
      ))}
    </nav>
  );
}
