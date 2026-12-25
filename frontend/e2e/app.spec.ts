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

test("shows personal statistics and the team list in the sidebar", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Моя статистика" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Моя статистика" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Создать команду" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Platform" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Разработчики" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "AI" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Настройки" })).toBeVisible();
});

test("shows every user on the administrator developers page", async ({
  page,
}) => {
  await mockApi(page, true, true);
  await page.goto("/developers");
  await expect(page.getByRole("heading", { name: "Разработчики" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Разработчики" })).toBeVisible();
  await expect(page.getByRole("link", { name: "mira" })).toBeVisible();
  await expect(page.getByText("на этой неделе").first()).toBeVisible();
  await expect(page.getByText("ИИ 100%")).toBeVisible();
  await page.getByRole("link", { name: "mira" }).click();
  await expect(page.getByRole("heading", { name: "mira" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Все разработчики" }),
  ).toBeVisible();
  await expect(
    page.locator("span.break-words").filter({ hasText: "Console" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Все разработчики" }).click();
  await expect(page.getByRole("heading", { name: "Разработчики" })).toBeVisible();
});

test("shows installation AI analytics for an administrator", async ({
  page,
}) => {
  await mockApi(page, true, true);
  await page.goto("/ai");
  await expect(page.getByRole("heading", { name: "AI" })).toBeVisible();
  await expect(page.getByText("Использование ИИ", { exact: true })).toBeVisible();
  await expect(page.getByText("Время с ИИ", { exact: true })).toBeVisible();
});

test("keeps the administrator developers page usable on a mobile viewport", async ({
  page,
}) => {
  await mockApi(page, true, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/developers");
  await expect(page.getByRole("heading", { name: "Разработчики" })).toBeVisible();
  await page.getByRole("button", { name: "Меню" }).click();
  await expect(page.getByRole("link", { name: "Настройки" })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  expect(overflow).toBe(0);
});

test("renders the synthetic team dashboard", async ({ page }) => {
  await mockApi(page);
  await page.goto("/teams/1");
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

test("shows account settings and administrator assignment", async ({
  page,
}) => {
  await mockApi(page, true, true);
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Настройки" })).toBeVisible();
  await expect(page.getByText("alex").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Выйти" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Назначить" })).toBeVisible();
  await expect(page.getByText("mira")).toBeVisible();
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
