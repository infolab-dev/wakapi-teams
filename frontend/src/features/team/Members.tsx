import type { Team } from "../../api/types";
import { ConfirmAction } from "../../components/ConfirmAction";
import { FilterOption, FilterSelect } from "../../components/FilterSelect";
import { NameForm } from "../../components/NameForm";
import { roles } from "../access/Access";
import { useUi } from "../../store/ui";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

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
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>Участники</CardTitle>
        {own && (
          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              label="Роль приглашённого"
              value={inviteRole}
              onValueChange={(value) =>
                setInviteRole(value as typeof inviteRole)
              }
            >
              {Object.entries(roles).map(([key, label]) => (
                <FilterOption key={key} value={key}>
                  {label}
                </FilterOption>
              ))}
            </FilterSelect>
            <NameForm
              label="Логин Wakapi"
              button="Пригласить"
              disabled={busy}
              onSubmit={onInvite}
            />
          </div>
        )}
      </CardHeader>
      <CardContent>
        {(team.members || []).map((member, index) => (
          <div key={member.user}>
            {index > 0 && <Separator />}
            <div className="flex flex-wrap items-center gap-3 py-3 break-words">
              <b className="mr-auto">{member.user}</b>
              <Badge variant="secondary">
                {member.active ? roles[member.role] : "Ожидает ответа"}
              </Badge>
              {own && member.user !== user && (
                <ConfirmAction
                  title={"Закрыть доступ для " + member.user + "?"}
                  description="Участник потеряет доступ к командным отчётам."
                  confirmLabel={member.active ? "Удалить" : "Отозвать"}
                  variant="outline"
                  onConfirm={() => onRemove(member.user)}
                >
                  {member.active ? "Удалить" : "Отозвать"}
                </ConfirmAction>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
