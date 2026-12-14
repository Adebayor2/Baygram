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
const bob = {
  id: "b2222222-122b-11e1-b85c-61cd3cbb3210",
  username: "bob",
  fullName: "Bob Example",
  avatarUrl: null,
};

async function mockApp(page: Page) {
  let hasOwnStory = false;
  let storyViewed = false;
  const ownStory = {
    id: "story-1",
    author: {
      id: alice.id,
      username: "alice",
      fullName: "Alice Example",
      avatarUrl: null,
    },
    media: {
      publicId: "story/alice",
      url: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
      type: "IMAGE",
      width: 1,
      height: 1,
      durationSec: null,
    },
    caption: "A new moment",
    createdAt: "2026-12-11T09:30:00.000Z",
    expiresAt: "2026-12-12T09:30:00.000Z",
    viewedByViewer: false,
    viewersCount: 0,
  };
  const bobStory = {
    ...ownStory,
    id: "story-2",
    author: bob,
    caption: "Bob's moment",
  };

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
    const request = route.request().postDataJSON() as {
      query: string;
      variables?: Record<string, unknown>;
    };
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
    if (query.includes("UnreadNotificationsCount")) {
      await route.fulfill({
        status: 200,
        json: { data: { unreadNotificationsCount: 0 } },
      });
      return;
    }
    if (query.includes("HomeFeed")) {
      await route.fulfill({
        status: 200,
        json: { data: { homeFeed: { items: [], nextCursor: null } } },
      });
      return;
    }
    if (query.includes("StoriesTray")) {
      const groups = [
        {
          author: bob,
          stories: [{ ...bobStory, viewedByViewer: storyViewed }],
          hasUnseen: !storyViewed,
          latestAt: bobStory.createdAt,
        },
      ];
      if (hasOwnStory) {
        groups.unshift({
          author: {
            id: alice.id,
            username: "alice",
            fullName: "Alice Example",
            avatarUrl: null,
          },
          stories: [ownStory],
          hasUnseen: false,
          latestAt: ownStory.createdAt,
        });
      }
      await route.fulfill({
        status: 200,
        json: { data: { storiesTray: groups } },
      });
      return;
    }
    if (query.includes("AvatarUploadSignature")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            createUploadSignature: {
              cloudName: "test",
              apiKey: "test-key",
              timestamp: 1,
              folder: "test",
              signature: "test-signature",
              resourceType: "image",
              uploadUrl: "https://api.cloudinary.com/v1_1/test/image/upload",
            },
          },
        },
      });
      return;
    }
    if (query.includes("CreateStory")) {
      hasOwnStory = true;
      ownStory.caption =
        (request.variables?.caption as string | null) ?? ownStory.caption;
      await route.fulfill({
        status: 200,
        json: { data: { createStory: ownStory } },
      });
      return;
    }
    if (query.includes("ViewStory")) {
      storyViewed = true;
      await route.fulfill({
        status: 200,
        json: { data: { viewStory: true } },
      });
      return;
    }
    if (query.includes("StoryViewers")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            storyViewers: { items: [bob], nextCursor: null },
          },
        },
      });
      return;
    }
    throw new Error(`Unhandled GraphQL request: ${query.slice(0, 100)}`);
  });
  await page.route("https://api.cloudinary.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      json: { public_id: "story/alice" },
    });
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

test("story tray, create, viewer, and accessibility work", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page);
  await expect(page.getByRole("navigation", { name: "Stories" })).toBeVisible();

  await page.getByRole("button", { name: "Your story" }).click();
  await page.locator("#story-file").setInputFiles({
    name: "story.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await page.getByLabel("Caption").fill("A new moment");
  await page.getByRole("button", { name: "Share story" }).click();
  await expect(page.getByRole("status")).toContainText("Story added.");

  await page.getByRole("button", { name: "bob" }).click();
  await expect(
    page.getByRole("dialog", { name: "Story viewer", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Bob's moment")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("dialog", { name: "Story viewer", exact: true }),
  ).toHaveCount(0);

  await page.clock.install();
  await page.getByRole("button", { name: "Your story" }).click();
  await expect(
    page.getByRole("dialog", { name: "Story viewer", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "0 viewers" }).click();
  await expect(page.getByRole("dialog", { name: "Story viewers" })).toBeVisible();
  await page.clock.runFor(10_000);
  await expect(
    page.getByRole("dialog", { name: "Story viewer", exact: true }),
  ).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});
