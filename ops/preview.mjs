import { chromium } from "playwright-core";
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
  await page.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.host !== "preview.invalid") return r.abort();
    if (u.pathname === "/api/me")
      return r.fulfill({
        json: {
          user: "alex",
          teams: [
            {
              id: 1,
              name: "Platform",
              owner: "mira",
              joined: true,
              role: "lead",
              projects: "*",
              organization: "Основная",
              members: users.map((user) => ({ user, active: true })),
            },
          ],
        },
      });
    if (u.pathname === "/api/report")
      return r.fulfill({
        json: {
          users,
          rows: u.searchParams.has("period")
            ? rows.map((x) => ({ ...x, Seconds: x.Seconds * 0.8 }))
            : rows,
          to: "2026-12-20T10:00:00Z",
        },
      });
    if (["/", "/dist/app.js", "/dist/app.css"].includes(u.pathname))
      return r.fulfill({
        path: path.join("web", u.pathname === "/" ? "index.html" : u.pathname),
      });
    return r.abort();
  });
  await page.goto("https://preview.invalid/");
  await page.getByText("Активность по дням").waitFor();
  const box = await page
    .locator("section")
    .filter({ hasText: "Активность по дням" })
    .boundingBox();
  await page.screenshot({
    path: ".github/assets/dashboard.png",
    clip: { x: 0, y: 0, width: 1180, height: box.y + box.height + 18 },
  });
} finally {
  await browser.close();
}
