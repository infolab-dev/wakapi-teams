import { expect, test } from "@playwright/test";
import { mockApi } from "./fixtures";

test("shows the login form for a guest", async ({ page }) => {
  await mockApi(page, false);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Вход в команду" })).toBeVisible();
  await expect(page.getByLabel("Логин Wakapi")).toBeVisible();
  await expect(page.getByLabel("Пароль Wakapi")).toBeVisible();
  await page.getByRole("tab", { name: "API-ключ" }).click();
  await expect(page.getByLabel("API-ключ Wakapi")).toBeVisible();
});

test("shows every user on the administrator overview", async ({ page }) => {
  await mockApi(page, true, true);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Обзор установки" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Все данные" })).toBeVisible();
  await expect(page.getByLabel("Участник")).toBeVisible();
  await expect(page.getByLabel("Участник")).toContainText("Все пользователи");
  await expect(
    page.locator("span.break-words").filter({ hasText: "mira" }),
  ).toBeVisible();
  await expect(
    page.locator("span.break-words").filter({ hasText: "Orbit" }),
  ).toBeVisible();
});

test("keeps the administrator overview usable on a mobile viewport", async ({
  page,
}) => {
  await mockApi(page, true, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Обзор установки" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  expect(overflow).toBe(0);
});

test("renders the synthetic team dashboard", async ({ page }) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.getByText("Активность по дням")).toBeVisible();
  await expect(page.getByText("Использование ИИ")).toBeVisible();
  await expect(page.getByText("Оценка расходов на ИИ")).toHaveCount(0);
  await page.getByLabel("Период").click();
  await page.getByRole("option", { name: "14 дней" }).click();
  await expect(page.getByLabel("Период")).toContainText("14 дней");
});

test("falls back to a 7-day period for an unknown days value", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/teams/1?days=foo");
  await expect(page.getByLabel("Период")).toContainText("7 дней");
});

test("keeps the dashboard usable on a mobile viewport", async ({ page }) => {
  await mockApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/teams/1");
  await expect(page.getByText("Активность по дням")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  expect(overflow).toBe(0);
});

test("uses a dark color scheme", async ({ page }) => {
  await mockApi(page);
  await page.goto("/teams/1");
  await expect(page.locator("html")).toHaveClass(/dark/);
  const scheme = await page.evaluate(
    () => getComputedStyle(document.documentElement).colorScheme,
  );
  expect(scheme).toContain("dark");
});
