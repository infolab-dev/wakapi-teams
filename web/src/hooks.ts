import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./api/client";
import { keys } from "./api/keys";
import {
  gitChoicesSchema,
  gitStatsSchema,
  integrationSchema,
  meSchema,
  reportSchema,
} from "./api/schemas";
import type { Me, Role } from "./api/types";
import type { ReportDays } from "./lib/days";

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
) {
  const params = new URLSearchParams({
    team: String(team),
    days: String(days),
  });
  if (period) params.set("period", period);
  if (ending) params.set("ending", ending);
  return useQuery({
    queryKey: keys.report(team, days, period || "", ending || ""),
    queryFn: () => api("report?" + params, undefined, reportSchema),
    enabled: team > 0,
  });
}

export function useGitSources(team: number) {
  return useQuery({
    queryKey: keys.gitSources(team),
    queryFn: () => api("git?list=1&team=" + team, undefined, gitChoicesSchema),
  });
}

export function useGitStats(team: number, days: ReportDays, source: string) {
  const params = new URLSearchParams({
    team: String(team),
    days: String(days),
    source,
  });
  return useQuery({
    queryKey: keys.git(team, days, source),
    queryFn: () => api("git?" + params, undefined, gitStatsSchema),
    enabled: false,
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
    mutationFn: (key: string) => api("login", { key }),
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

export function usePriceMutation(team: number) {
  const refresh = useInvalidateMe();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api("price", { team, ...payload }),
    onSuccess: () => refresh(),
  });
}

export function useDashboardMutation() {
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
