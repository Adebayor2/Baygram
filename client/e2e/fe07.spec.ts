import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const accessToken =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjQ3MjA0OTkyMDB9.test-signature";
const alice = {
  id: "d9428888-122b-11e1-b85c-61cd3cbb3210",
  aud: "authenticated",
  role: "authenticated",
  email: "alice@example.com",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  identities: [],
  created_at: "2026-01-01T00:00:00.000Z",
};

async function mockApp(page: Page) {
  let unreadCount = 2;
  const notifications = [
    {
      id: "notification-1",
      type: "LIKE",
      actor: {
        id: "b2222222-122b-11e1-b85c-61cd3cbb3210",
        username: "bob",
        fullName: "Bob Example",
        avatarUrl: null,
      },
      post: { id: "post-1" },
      comment: null,
      readAt: null,
      createdAt: "2026-12-11T09:30:00.000Z",
    },
    {
      id: "notification-2",
      type: "FOLLOW",
      actor: {
        id: "c3333333-122b-11e1-b85c-61cd3cbb3210",
        username: "carol",
        fullName: "Carol Example",
        avatarUrl: null,
      },
      post: null,
      comment: null,
      readAt: "2026-12-11T08:30:00.000Z",
      createdAt: "2026-12-11T08:30:00.000Z",
    },
  ];

  await page.route("**/auth/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/token")) {
      await route.fulfill({
        status: 200,
        json: {
          access_token: accessToken,
          token_type: "bearer",
          expires_in: 3600,
          expires_at: 4_720_499_200,
          refresh_token: "refresh-test-token",
          user: alice,
        },
      });
      return;
    }
    if (path.endsWith("/user")) {
      await route.fulfill({ status: 200, json: alice });
      return;
    }
    await route.fulfill({ status: 200, json: {} });
  });

  await page.route("http://localhost:4000/graphql", async (route) => {
    const request = route.request().postDataJSON() as { query: string; variables?: { id?: string } };
    const query = request.query;
    if (query.includes("CurrentMe")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            me: {
              id: alice.id,
              username: "alice",
              fullName: "Alice Example",
              avatarUrl: null,
            },
          },
        },
      });
      return;
    }
    if (query.includes("HomeFeed")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            homeFeed: { items: [], nextCursor: null },
          },
        },
      });
      return;
    }
    if (query.includes("StoriesTray")) {
      await route.fulfill({
        status: 200,
        json: { data: { storiesTray: [] } },
      });
      return;
    }
    if (query.includes("UnreadNotificationsCount")) {
      await route.fulfill({
        status: 200,
        json: { data: { unreadNotificationsCount: unreadCount } },
      });
      return;
    }
    if (query.includes("MarkNotificationRead")) {
      const target = notifications.find(
        (notification) => notification.id === request.variables?.id,
      );
      if (target) target.readAt = "2026-12-11T10:00:00.000Z";
      unreadCount = Math.max(0, unreadCount - 1);
      await route.fulfill({
        status: 200,
        json: { data: { markNotificationRead: true } },
      });
      return;
    }
    if (query.includes("MarkAllNotificationsRead")) {
      notifications.forEach((notification) => {
        notification.readAt = notification.readAt ?? "2026-12-11T10:00:00.000Z";
      });
      unreadCount = 0;
      await route.fulfill({
        status: 200,
        json: { data: { markAllNotificationsRead: true } },
      });
      return;
    }
    if (query.includes("Notifications")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            notifications: { items: notifications, nextCursor: null },
          },
        },
      });
      return;
    }
    throw new Error(`Unhandled GraphQL request: ${query.slice(0, 100)}`);
  });
}

async function signIn(page: Page) {
  await mockApp(page);
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Correct123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/feed");
}

test("notification badge, list, read state, and mark-all work", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page);

  await expect(page.getByLabel("2 unread").first()).toBeVisible();

  await page.locator('header a[href="/notifications"]').click();
  await expect(page).toHaveURL("/notifications");
  await expect(page.getByRole("heading", { name: "Notifications" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "New" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Earlier" })).toBeVisible();
  await expect(page.getByText("Bob Example liked your post")).toBeVisible();

  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByRole("button", { name: "Mark all as read" })).toHaveCount(0);
  await expect(page.getByLabel("2 unread")).toHaveCount(0);

  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});
