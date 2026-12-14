import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Route } from "@playwright/test";

const token =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjQ3MjA0OTkyMDB9.test-signature";
const testUser = {
  id: "d9428888-122b-11e1-b85c-61cd3cbb3210",
  aud: "authenticated",
  role: "authenticated",
  email: "alice@example.com",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  identities: [],
  created_at: "2026-01-01T00:00:00.000Z",
};

async function mockAuth(
  page: Page,
  options: {
    profile?: { id: string; username: string } | null;
    signupSession?: boolean;
    unauthenticatedAfterFirstMe?: boolean;
  } = {},
) {
  let meRequestCount = 0;
  await page.route("**/auth/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (path.endsWith("/token")) {
      const body = route.request().postDataJSON() as { password?: string };
      if (body.password !== "Correct123") {
        await route.fulfill({
          status: 400,
          json: {
            code: "invalid_credentials",
            message: "Invalid login credentials",
          },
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
          user: testUser,
        },
      });
      return;
    }
    if (path.endsWith("/signup")) {
      await route.fulfill({
        status: 200,
        json: {
          user: testUser,
          session: options.signupSession
            ? {
                access_token: token,
                token_type: "bearer",
                expires_in: 3600,
                expires_at: 4_720_499_200,
                refresh_token: "refresh-test-token",
                user: testUser,
              }
            : null,
        },
      });
      return;
    }
    if (
      path.endsWith("/recover") ||
      path.endsWith("/resend") ||
      path.endsWith("/logout")
    ) {
      await route.fulfill({ status: 200, json: {} });
      return;
    }
    if (path.endsWith("/user")) {
      const authorization = route.request().headers().authorization ?? "";
      if (authorization.includes(token))
        await route.fulfill({ status: 200, json: testUser });
      else
        await route.fulfill({
          status: 401,
          json: { message: "Auth session missing!" },
        });
      return;
    }
    await route.fulfill({ status: 200, json: {} });
  });

  await page.route("http://localhost:4000/graphql", async (route: Route) => {
    const body = route.request().postDataJSON() as {
      query: string;
      variables?: Record<string, unknown>;
    };
    if (body.query.includes("CheckUsername")) {
      const username = String(body.variables?.username ?? "");
      await route.fulfill({
        status: 200,
        json: { data: { profile: username === "taken" ? { username } : null } },
      });
      return;
    }
    if (body.query.includes("CreateProfile")) {
      const username = String(body.variables?.username ?? "");
      await route.fulfill({
        status: 200,
        json: { data: { createProfile: { id: testUser.id, username } } },
      });
      return;
    }
    if (
      options.unauthenticatedAfterFirstMe &&
      body.query.includes("CurrentMe") &&
      ++meRequestCount > 1
    ) {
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
    await route.fulfill({
      status: 200,
      json: { data: { me: options.profile ?? null } },
    });
  });
}

test("home shows login, switches to signup, and preserves the email", async ({
  page,
}) => {
  await mockAuth(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Share moments.*Stay close/ }),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: "Log in" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.getByLabel("Email", { exact: true }).fill("person@example.com");
  await page.getByRole("tab", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\?mode=signup$/);
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(
    "person@example.com",
  );
});

test("callback errors explain that the link expired", async ({ page }) => {
  await mockAuth(page);
  await page.goto("/?auth=callback-error");
  await expect(
    page.getByText(
      "That sign-in link is invalid or has expired. Request a new link and try again.",
    ),
  ).toBeVisible();
  await expect(page).toHaveURL("/?auth=callback-error");
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});

test("signup validates email and all password rules", async ({ page }) => {
  await mockAuth(page);
  await page.goto("/?mode=signup");
  const email = page.getByLabel("Email", { exact: true });
  const password = page.getByLabel("Password", { exact: true });
  await email.fill("not-an-email");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter a valid email address.")).toBeVisible();

  await email.fill("person@example.com");
  await password.fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page
      .getByText("Use at least 8 characters with a letter and a number.")
      .first(),
  ).toBeVisible();
  await password.fill("12345678");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page
      .getByText("Use at least 8 characters with a letter and a number.")
      .first(),
  ).toBeVisible();
  await password.fill("lettersOnly");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page
      .getByText("Use at least 8 characters with a letter and a number.")
      .first(),
  ).toBeVisible();
});

test("wrong password shows a friendly login message", async ({ page }) => {
  await mockAuth(page);
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Wrong123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
});

test("signup confirms by email without revealing existing accounts", async ({
  page,
}) => {
  await mockAuth(page);
  await page.goto("/?mode=signup");
  await page.getByLabel("Email", { exact: true }).fill("person@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Friendly123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your email" }),
  ).toBeVisible();
  await expect(page.getByText("We sent a confirmation link to")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Resend email/ }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Back to log in" }),
  ).toBeVisible();
});

test("forgot password always shows the same confirmation", async ({ page }) => {
  await mockAuth(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email", { exact: true }).fill("unknown@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(
    page.getByText(
      "If an account exists for that email, a reset link is on its way.",
    ),
  ).toBeVisible();
});

test("route guard redirects signed-out visitors and login/logout work", async ({
  page,
}) => {
  await mockAuth(page, { profile: { id: testUser.id, username: "alice" } });
  await page.goto("/feed");
  await expect(page).toHaveURL("/");
  await page.getByLabel("Email", { exact: true }).fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Correct123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/feed");
  await expect(
    page.getByRole("button", { name: "Log out" }),
  ).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL("/feed");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/");
});

test("onboarding reports taken and reserved usernames", async ({ page }) => {
  await mockAuth(page);
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Correct123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/onboarding");
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
  const username = page.getByLabel("Username", { exact: true });
  await username.fill("taken");
  await expect(page.locator("#username-message")).toHaveText(
    "That username is already taken.",
  );
  await username.fill("admin");
  await username.blur();
  await expect(page.locator("#username-message")).toHaveText(
    "That username is reserved.",
  );
});

test("mobile login has no overflow or serious accessibility violations", async ({
  page,
}) => {
  await mockAuth(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
