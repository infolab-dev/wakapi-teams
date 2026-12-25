import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import { keys } from "./keys";
import {
  adminsSchema,
  developersSchema,
  integrationSchema,
  meSchema,
  reportSchema,
} from "./schemas";
import type { Me, Role } from "./types";
import type { LoginValues } from "../forms/schemas";
import type { ReportDays } from "../lib/days";

export function fetchMe() {
  return api("me", undefined, meSchema);
}

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: fetchMe,
    retry: false,
  });
}

export function useReport(
  team: number,
  days: ReportDays,
  period?: "previous",
  ending?: string,
  scope?: "all",
) {
  const params = new URLSearchParams({
    team: String(team),
    days: String(days),
  });
  if (period) params.set("period", period);
  if (ending) params.set("ending", ending);
  if (scope) params.set("scope", scope);
  return useQuery({
    queryKey: keys.report(team, days, period || "", ending || "", scope || ""),
    queryFn: () => api("report?" + params, undefined, reportSchema),
    enabled: team >= 0,
  });
}

export function useDevelopers(enabled: boolean) {
  return useQuery({
    queryKey: keys.developers,
    queryFn: () => api("developers", undefined, developersSchema),
    enabled,
  });
}

export function useAdmins(enabled: boolean) {
  return useQuery({
    queryKey: keys.admins,
    queryFn: () => api("admins", undefined, adminsSchema),
    enabled,
  });
}

export function useAdminMutation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (vars: { action: "grant" | "revoke"; username: string }) =>
      api("admins", vars),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: keys.admins });
      client.invalidateQueries({ queryKey: keys.me });
    },
  });
}

export function useInvalidateMe() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: keys.me });
}

export function isUnauthorized(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

export function useLogin() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (credentials: LoginValues) => api("login", credentials),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useLogout() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api("logout", {}),
    onSuccess: () => client.clear(),
  });
}

export function useTeamMutation() {
  const refresh = useInvalidateMe();
  return useMutation({
    mutationFn: (vars: {
      action: string;
      value?: string;
      team: number;
      role?: Role;
    }) =>
      api("team", {
        action: vars.action,
        value: vars.value || "",
        team: vars.team,
        role: vars.role || "member",
      }),
    onSuccess: () => refresh(),
  });
}

export function useSavedReportMutation() {
  const refresh = useInvalidateMe();
  return useMutation({
    mutationFn: (view: Record<string, unknown>) => api("dashboard", view),
    onSuccess: () => refresh(),
  });
}

export function useIntegrationMutation(team: number) {
  const refresh = useInvalidateMe();
  return useMutation({
    mutationFn: (vars: { action: string; days?: number }) =>
      api(
        "integration",
        { team, action: vars.action, days: vars.days },
        integrationSchema,
      ),
    onSuccess: () => refresh(),
  });
}

export async function fetchReport(
  team: number,
  days: number,
  ending: string,
) {
  const params = new URLSearchParams({
    team: String(team),
    days: String(days),
    ending,
  });
  return api("report?" + params, undefined, reportSchema);
}

export async function refreshMe(client: ReturnType<typeof useQueryClient>) {
  return client.fetchQuery({ queryKey: keys.me, queryFn: fetchMe });
}

export type { Me };
