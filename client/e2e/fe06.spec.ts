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

function post(id: string, caption: string) {
  return {
    id,
    caption,
    media: [
      {
        publicId: `media-${id}`,
        url: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
        type: "IMAGE",
        width: 1,
        height: 1,
        durationSec: null,
      },
    ],
    author: {
      id: "b2222222-122b-11e1-b85c-61cd3cbb3210",
      username: "bob",
      fullName: "Bob Example",
      avatarUrl: null,
    },
    likesCount: 0,
    commentsCount: 0,
    viewerHasLiked: false,
    viewerHasSaved: false,
    createdAt: "2026-04-15T12:00:00.000Z",
  };
}

async function mockApp(page: Page) {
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
    if (query.includes("StoriesTray")) {
      await route.fulfill({
        status: 200,
        json: { data: { storiesTray: [] } },
      });
      return;
    }
    if (query.includes("HomeFeed")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            homeFeed: {
              items: [post("post-1", "Newest #lagos post")],
              nextCursor: null,
            },
          },
        },
      });
      return;
    }
    if (query.includes("ExplorePosts")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            explore: {
              items: [post("post-2", "Explore #lagos")],
              nextCursor: null,
            },
          },
        },
      });
      return;
    }
    if (query.includes("SearchUsers")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            searchUsers: {
              items: [
                {
                  id: alice.id,
                  username: "alice",
                  fullName: "Alice Example",
                  avatarUrl: null,
                },
              ],
              nextCursor: null,
            },
          },
        },
      });
      return;
    }
    if (query.includes("SearchHashtags")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            searchHashtags: [{ name: "lagos", postsCount: 2 }],
          },
        },
      });
      return;
    }
    if (query.includes("HashtagPosts")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            hashtagPosts: {
              items: [post("post-3", "A #lagos post")],
              nextCursor: null,
            },
          },
        },
      });
      return;
    }
    if (query.includes("LikePost")) {
      const target = post("post-1", "Newest #lagos post");
      target.viewerHasLiked = true;
      target.likesCount = 1;
      await route.fulfill({ status: 200, json: { data: { likePost: target } } });
      return;
    }
    if (query.includes("UnlikePost")) {
      await route.fulfill({
        status: 200,
        json: { data: { unlikePost: post("post-1", "Newest #lagos post") } },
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

test("feed, explore, search, and hashtag pages work", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page);
  await expect(page.getByRole("heading", { name: "Your feed" })).toBeVisible();
  await expect(page.getByText("Newest #lagos post")).toBeVisible();
  let accessibility = await new AxeBuilder({ page }).analyze();
  expect(
    accessibility.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  await expect(
    page.getByRole("link", { name: "Open post by @bob" }),
  ).toHaveCount(0);
  await page.getByLabel("Post media by @bob; double-click to like").dblclick();
  await expect(
    page.getByRole("button", { name: "Unlike post, 1 like" }),
  ).toBeVisible();

  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /View \d+ comments on post by @bob/ }),
  ).toBeVisible();
  accessibility = await new AxeBuilder({ page }).analyze();
  expect(
    accessibility.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  await page.goto("/explore?q=al");
  await expect(page.getByRole("heading", { name: "Search: al" })).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: /Alice Example/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: /lagos/ }),
  ).toBeVisible();
  accessibility = await new AxeBuilder({ page }).analyze();
  expect(
    accessibility.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  await page.goto("/explore/tags/lagos");
  await expect(page.getByRole("heading", { name: "#lagos" })).toBeVisible();
  await expect(page.getByText("A #lagos post")).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});
