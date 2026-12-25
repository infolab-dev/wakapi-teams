import { chromium } from "../frontend/node_modules/playwright-core/index.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const origin = process.env.TEAMS_PUBLIC_URL;
const wakapi = process.env.TEAMS_WAKAPI_URL;
if (process.env.TEAMS_SMOKE !== "1")
  throw Error("Set TEAMS_SMOKE=1 to run against the managed installation");
if (!origin || !wakapi)
  throw Error("Set TEAMS_PUBLIC_URL and TEAMS_WAKAPI_URL");
const cfg = fs.readFileSync(process.env.HOME + "/.wakatime.cfg", "utf8");
assert.match(
  cfg,
  new RegExp(
    "^api_url\\s*=\\s*" + wakapi.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/api\\s*$",
    "m",
  ),
);
const key = cfg.match(/^api_key\s*=\s*(\S+)/m)[1];
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 900 },
  });
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on("pageerror", () => errors.push("React"));
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(new URL(r.url()).pathname, r.status());
  });
  const name = "QA-" + randomUUID().slice(0, 10);
  const button = (n) => page.getByRole("button", { name: n, exact: true });
  await page.goto(origin);
  await page.getByRole("tab", { name: "API-ключ", exact: true }).click();
  await page.getByLabel("API-ключ Wakapi").fill(key);
  await button("Войти").click();
  await page.getByRole("button", { name: "Создать команду", exact: true }).click();
  await page.getByLabel("Название команды").fill(name);
  await button("Создать").click();
  await page.getByRole("link", { name, exact: true }).waitFor();
  try {
    await page.getByText("Использование ИИ", { exact: true }).waitFor();
    console.log("AI models", await page.locator("tbody tr").count());
    assert.ok(await page.locator("tbody tr").count());
    const dl = page.waitForEvent("download");
    await button("CSV").click();
    const file = await dl;
    console.log(
      "CSV",
      file.suggestedFilename(),
      (await file.failure()) === null,
    );
    for (const width of [1366, 390]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await button("Удалить команду").click();
    await button("Удалить").click();
    await page.getByRole("link", { name, exact: true }).waitFor({ state: "hidden" });
    await page.getByRole("link", { name: "Настройки", exact: true }).click();
    await button("Выйти").click();
    await button("Войти").waitFor();
  }
} finally {
  await browser.close();
}
