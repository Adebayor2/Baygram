import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const token =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjQ3MjA0OTkyMDB9.test-signature";
const user = {
  id: "d9428888-122b-11e1-b85c-61cd3cbb3210",
  aud: "authenticated",
  role: "authenticated",
  email: "alice@example.com",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  identities: [],
  created_at: "2026-01-01T00:00:00.000Z",
};
const profile = {
  id: user.id,
  username: "alice",
  fullName: "Alice Example",
  avatarUrl: null,
};

async function mockSession(
  page: Page,
  expireAfterLogin = false,
  malformedFeed = false,
) {
  let meCalls = 0;
  await page.route("**/auth/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/token")) {
      const body = route.request().postDataJSON() as { password?: string };
      if (body.password !== "Correct123") {
        await route.fulfill({
          status: 400,
          json: { code: "invalid_credentials", message: "Invalid credentials" },
        });
        return;
      }
      await route.fulfill({
        status: 200,
        json: {
          access_token: token,
          token_type: "bearer",
          expires_in: 3600,
          expires_at: 4_720_499_200,
          refresh_token: "refresh-test-token",
          user,
        },
      });
      return;
    }
    if (path.endsWith("/user")) {
      await route.fulfill({ status: 200, json: user });
      return;
    }
    if (path.endsWith("/logout")) {
      await route.fulfill({ status: 200, json: {} });
      return;
    }
    await route.fulfill({ status: 200, json: {} });
  });

  await page.route("http://localhost:4000/graphql", async (route) => {
    const body = route.request().postDataJSON() as {
      query: string;
      variables?: Record<string, unknown>;
    };
    if (body.query.includes("ProfileByUsername")) {
      const username = String(body.variables?.username ?? "");
      await route.fulfill({
        status: 200,
        json: {
          data: {
            profile: {
              id: user.id,
              username,
              fullName: "Alice Example",
              bio: "Hello",
              avatarUrl: null,
              isPrivate: false,
              postsCount: 0,
              followersCount: 0,
              followingCount: 0,
              viewerFollowStatus: "SELF",
              followsViewer: false,
              viewerIsBlocking: false,
            },
          },
        },
      });
      return;
    }
    if (expireAfterLogin && body.query.includes("CurrentMe") && ++meCalls > 1) {
      await route.fulfill({
        status: 200,
        json: {
          errors: [
            {
              message: "Your session expired.",
              extensions: { code: "UNAUTHENTICATED" },
            },
          ],
        },
      });
      return;
    }
    if (body.query.includes("HomeFeed")) {
      await route.fulfill({
        status: 200,
        json: malformedFeed
          ? { data: {} }
          : { data: { homeFeed: { items: [], nextCursor: null } } },
      });
      return;
    }
    await route.fulfill({ status: 200, json: { data: { me: profile } } });
  });
}

async function signIn(
  page: Page,
  expireAfterLogin = false,
  malformedFeed = false,
) {
  await mockSession(page, expireAfterLogin, malformedFeed);
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Correct123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/feed", { timeout: 15_000 });
}

test("five mobile tabs navigate and show the active destination", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  const destinations = [
    ["Home", "/feed"],
    ["Explore", "/explore"],
    ["Create", "/create"],
    ["Reels", "/reels"],
    ["Profile", "/alice"],
  ] as const;
  for (const [label, href] of destinations) {
    const link =
      label === "Profile"
        ? page.getByRole("link", { name: /Profile$/ })
        : page.getByRole("link", { name: label, exact: true });
    await link.click();
    await expect(page).toHaveURL(href, { timeout: 15_000 });
    await expect(link).toHaveAttribute("aria-current", "page");
    if (href === "/reels") {
      const results = await new AxeBuilder({ page }).analyze();
      expect(
        results.violations.filter((violation) =>
          ["critical", "serious"].includes(violation.impact ?? ""),
        ),
      ).toEqual([]);
    }
  }
});

test("an invalid feed response shows an error without breaking navigation", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, false, true);
  await expect(
    page.getByRole("heading", { name: "Couldn’t load your feed" }),
  ).toBeVisible({ timeout: 15_000 });
  await page.getByRole("link", { name: "Explore", exact: true }).click();
  await expect(page).toHaveURL("/explore");
});

test("sidebar, rail, and user menu adapt across desktop breakpoints", async ({
  page,
}) => {
  await signIn(page);
  await expect(
    page.getByRole("link", { name: /Alice Example.*@alice/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Home", exact: true }),
  ).toHaveAttribute("aria-current", "page");

  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("an expired API token signs out and redirects to login", async ({
  page,
}) => {
  await signIn(page, true);
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});

test("unknown nested routes show the branded 404", async ({ page }) => {
  await signIn(page);
  await page.goto("/unknown/path");
  await expect(
    page.getByRole("heading", { name: "This page isn’t here" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "BayGram home" })).toBeVisible();
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});
