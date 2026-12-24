import { Link } from "react-router";
import type { Team } from "../../api/types";

export function TeamNav({ teams, current }: { teams: Team[]; current: number }) {
  return (
    <nav className="my-3 mb-[22px] flex max-w-full flex-wrap gap-3">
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
