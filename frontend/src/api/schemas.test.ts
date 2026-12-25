import { describe, expect, it } from "vitest";
import { developersSchema, meSchema, reportSchema } from "./schemas";

const me = {
  user: "alex",
  admin: false,
  owner: false,
  teams: [
    {
      id: 1,
      name: "Platform",
      owner: "mira",
      joined: "2026-12-01T00:00:00Z",
      organization: "Основная",
      role: "lead",
      projects: "*",
      members: [{ user: "alex", active: true, role: "member" }],
    },
  ],
};

const report = {
  from: "2026-12-14T00:00:00Z",
  to: "2026-12-20T10:00:00Z",
  users: ["alex"],
  rows: [
    {
      User: "alex",
      Day: "2026-12-14",
      Project: "Atlas",
      Editor: "GoLand",
      Language: "Go",
      Category: "coding",
      Model: "",
      Seconds: 1500,
      Events: 40,
      InputTokens: 0,
      OutputTokens: 0,
      CachedTokens: 0,
      AIChanges: 0,
      HumanChanges: 4,
      TokenEvents: 0,
    },
  ],
};

describe("API schemas", () => {
  it("accepts the session and report payloads", () => {
    expect(meSchema.parse(me).user).toBe("alex");
    expect(reportSchema.parse(report).rows).toHaveLength(1);
    expect(
      developersSchema.parse([
        { username: "alex", seconds: 3600, aiShare: 20 },
        { username: "mira", seconds: 0, aiShare: null },
      ]),
    ).toHaveLength(2);
  });

  it("rejects incomplete payloads", () => {
    expect(meSchema.safeParse({ user: "alex" }).success).toBe(false);
    expect(reportSchema.safeParse({ users: [], rows: [], to: report.to }).success).toBe(
      false,
    );
  });
});
