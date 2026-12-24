import type { Team } from "../../api/types";
import { NameForm } from "../../components/NameForm";
import { Button, Select } from "../../components/ui";
import { roles } from "../access/Access";
import { useUi } from "../../store/ui";

export function Members({
  team,
  user,
  own,
  busy,
  onInvite,
  onRemove,
}: {
  team: Team;
  user: string;
  own: boolean;
  busy: boolean;
  onInvite: (value: string) => Promise<void>;
  onRemove: (value: string) => Promise<void>;
}) {
  const inviteRole = useUi((state) => state.inviteRole);
  const setInviteRole = useUi((state) => state.setInviteRole);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[20px]">Участники</h2>
        {own && (
          <Select
            aria-label="Роль приглашённого"
            value={inviteRole}
            onChange={(event) =>
              setInviteRole(event.target.value as typeof inviteRole)
            }
          >
            {Object.entries(roles).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        )}
        {(own || team.role === "lead") && (
          <NameForm
            label="Логин Wakapi"
            button="Пригласить"
            disabled={busy}
            onSubmit={onInvite}
          />
        )}
      </div>
      {(team.members || []).map((member) => (
        <div
          className="flex flex-wrap items-center gap-3 border-t border-[#edf0f6] py-3.5 break-words"
          key={member.user}
        >
          <b className="mr-auto">{member.user}</b>
          <span className="text-muted">
            {member.user === team.owner
              ? "Владелец"
              : member.active
                ? roles[member.role]
                : "Ожидает ответа"}
          </span>
          {own && member.user !== user && (
            <Button
              tone="light"
              onClick={() =>
                confirm("Закрыть доступ для " + member.user + "?") &&
                onRemove(member.user)
              }
            >
              {member.active ? "Удалить" : "Отозвать"}
            </Button>
          )}
        </div>
      ))}
    </section>
  );
}
