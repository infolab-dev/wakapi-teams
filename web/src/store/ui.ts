import { create } from "zustand";
import type { Role } from "../api/types";

type UiState = {
  inviteRole: Role;
  setInviteRole: (role: Role) => void;
};

export const useUi = create<UiState>((set) => ({
  inviteRole: "member",
  setInviteRole: (inviteRole) => set({ inviteRole }),
}));
