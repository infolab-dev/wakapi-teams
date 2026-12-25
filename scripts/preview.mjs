import { chromium } from "../frontend/node_modules/playwright-core/index.mjs";
import fs from "node:fs";
import path from "node:path";

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1180, height: 1350 },
    deviceScaleFactor: 1.5,
  });
  const users = ["alex", "mira", "leo"];
  const rows = [4, 6, 3, 8, 5, 2, 7].flatMap((hours, i) =>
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
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.host !== "preview.invalid") return route.abort();
    if (url.pathname === "/api/me")
      return route.fulfill({
        json: {
          user: "alex",
          admin: false,
          teams: [
            {
              id: 1,
              name: "Platform",
              owner: "mira",
              joined: "2026-12-01T00:00:00Z",
              role: "lead",
              projects: "*",
              organization: "Основная",
              delegated_at: null,
              members: users.map((user) => ({
                user,
                active: true,
                role: "member",
              })),
            },
          ],
        },
      });
    if (url.pathname === "/api/report")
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
    if (url.pathname === "/api/git") return route.fulfill({ json: [] });
    const relative =
      url.pathname === "/" ? "index.html" : url.pathname.replace(/^\//, "");
    const file = path.join("frontend", "dist", relative);
    if (fs.existsSync(file) && fs.statSync(file).isFile())
      return route.fulfill({ path: file });
    return route.fulfill({ path: path.join("frontend", "dist", "index.html") });
  });
  await page.goto("https://preview.invalid/");
  await page.getByText("Активность по дням").waitFor();
  const box = await page
    .locator("section")
    .filter({ hasText: "Активность по дням" })
    .boundingBox();
  fs.mkdirSync("test-results", { recursive: true });
  await page.screenshot({
    path: "test-results/dashboard.png",
    clip: { x: 0, y: 0, width: 1180, height: box.y + box.height + 18 },
  });
} finally {
  await browser.close();
}
