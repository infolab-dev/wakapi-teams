import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { refreshMe, useTeamMutation } from "../api/queries";
import { NameForm } from "./NameForm";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function CreateTeamDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useTeamMutation();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError("");
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Новая команда</DialogTitle>
          <DialogDescription>
            Вы станете первым руководителем и сможете пригласить коллег по логину
            Wakapi.
          </DialogDescription>
        </DialogHeader>
        <NameForm
          label="Название команды"
          button="Создать"
          disabled={create.isPending}
          onSubmit={async (value) => {
            setError("");
            try {
              await create.mutateAsync({
                action: "create",
                value,
                team: 0,
                role: "lead",
              });
              const next = await refreshMe(client);
              const created = next.teams.find(
                (team) => team.name === value && team.owner === next.user,
              );
              onOpenChange(false);
              if (created) navigate("/teams/" + created.id);
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Не удалось создать команду",
              );
            }
          }}
        />
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </DialogContent>
    </Dialog>
  );
}
