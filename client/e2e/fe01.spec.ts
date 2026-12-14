import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("design guide shows the foundations and component states", async ({
  page,
}) => {
  await page.goto("/design");
  await expect(
    page.getByRole("heading", { name: "Style guide" }),
  ).toBeVisible();
  for (const heading of [
    "Color tokens",
    "Type scale",
    "Icon set",
    "Buttons",
    "Fields",
    "Navigation controls",
    "Avatars and badges",
    "Feedback and states",
  ]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Loading" })).toBeDisabled();
  await expect(page.getByText("That username is already taken.")).toBeVisible();
});

test("keyboard focus stays visible and segmented controls support arrows", async ({
  page,
}) => {
  await page.goto("/design");
  const firstTab = page.getByRole("tab", { name: "Log in" });
  await firstTab.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Create account" })).toBeFocused();
  await expect(page.getByRole("tabpanel").first()).toContainText(
    "Create account",
  );
  await expect(page.getByRole("tab", { name: "Create account" })).toHaveCSS(
    "outline-style",
    "solid",
  );
});

test("has no serious accessibility violations or mobile overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/design");
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
