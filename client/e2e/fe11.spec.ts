import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("manifest, offline page, and connection status are available", async ({
  page,
}) => {
  await page.goto("/");
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) throw new Error("The web app manifest link is missing.");
    const response = await fetch(link.href);
    if (!response.ok) throw new Error("The web app manifest could not be loaded.");
    return response.json();
  });
  expect(
    await page.locator('link[rel="apple-touch-icon"]').getAttribute("href"),
  ).toBe("/icons/icon-192.png");

  expect(manifest).toMatchObject({
    name: "BayGram",
    short_name: "BayGram",
    start_url: "/",
    display: "standalone",
    theme_color: "#003152",
    background_color: "#FFFFFF",
  });
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: "192x192" }),
      expect.objectContaining({ sizes: "512x512", purpose: "any" }),
      expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
    ]),
  );

  await page.context().setOffline(true);
  await expect(page.getByText("You’re offline. Some features may be unavailable.")).toBeVisible();
  await page.context().setOffline(false);

  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: "You’re offline" })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  for (const path of ["/terms", "/privacy"]) {
    await page.goto(path);
    const accessibility = await new AxeBuilder({ page }).analyze();
    expect(
      accessibility.violations.filter((violation) =>
        ["critical", "serious"].includes(violation.impact ?? ""),
      ),
    ).toEqual([]);
  }
});
