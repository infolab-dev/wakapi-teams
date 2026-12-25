import type { Page } from "@playwright/test";

const users = ["alex", "mira", "leo"];

export const rows = [4, 6, 3, 8, 5, 2, 7].flatMap((hours, i) =>
  users.map((User, j) => ({
    User,
    Day: "2026-12-" + (14 + i),
    Project: ["Atlas", "Console", "Orbit"][j],
    Editor: ["GoLand", "VS Code", "Zed"][j],
    Language: ["Go", "TypeScript", "Rust"][j],
    Category: j === 1 ? "ai coding" : "coding",
    Model: j === 1 ? "Example AI" : "",
    Seconds: hours * [1500, 1100, 1000][j],
    Events: hours * 40,
    TokenEvents: j === 1 ? hours * 13 : 0,
    InputTokens: j === 1 ? hours * 3100 : 0,
    OutputTokens: j === 1 ? hours * 600 : 0,
    CachedTokens: 0,
    AIChanges: j === 1 ? hours * 21 : 0,
    HumanChanges: j === 1 ? 0 : hours * 4,
  })),
);

export async function mockApi(page: Page, signedIn = true, admin = false) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/me") {
      if (!signedIn) {
        return route.fulfill({
          status: 401,
          json: { error: "Unauthorized" },
        });
      }
      return route.fulfill({
        json: {
          user: "alex",
          admin,
          owner: admin,
          teams: [
            {
              id: 1,
              name: "Platform",
              owner: "mira",
              joined: "2026-12-01T00:00:00Z",
              role: "lead",
              projects: "*",
              organization: "Основная",
              members: users.map((user) => ({
                user,
                active: true,
                role: "member",
              })),
            },
          ],
        },
      });
    }
    if (url.pathname === "/api/report") {
      return route.fulfill({
        json: {
          users,
          rows: url.searchParams.has("period")
            ? rows.map((row) => ({ ...row, Seconds: row.Seconds * 0.8 }))
            : rows,
          from: "2026-12-14T00:00:00Z",
          to: "2026-12-20T10:00:00Z",
        },
      });
    }
    if (url.pathname === "/api/developers") {
      if (!admin) {
        return route.fulfill({
          status: 403,
          json: { error: "Forbidden" },
        });
      }
      return route.fulfill({
        json: [
          { username: "alex", seconds: 52500, aiShare: 0 },
          { username: "mira", seconds: 38500, aiShare: 100 },
          { username: "leo", seconds: 35000, aiShare: 0 },
        ],
      });
    }
    if (url.pathname === "/api/avatar") {
      return route.fulfill({
        status: 200,
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#444"/></svg>',
      });
    }
    if (url.pathname === "/api/admins") {
      if (!admin) {
        return route.fulfill({
          status: 403,
          json: { error: "Forbidden" },
        });
      }
      return route.fulfill({
        json: [
          { username: "alex", owner: true },
          { username: "mira", owner: false },
        ],
      });
    }
    if (url.pathname === "/api/login" || url.pathname === "/api/logout") {
      return route.fulfill({ json: true });
    }
    return route.fulfill({ status: 404, json: { error: "Not Found" } });
  });
}
