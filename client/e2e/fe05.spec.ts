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

type MockMedia = {
  publicId: string;
  url: string;
  type: "IMAGE" | "VIDEO";
  width: number;
  height: number;
  durationSec: number | null;
};
type MockPost = {
  id: string;
  caption: string | null;
  media: MockMedia[];
  author: {
    id: string;
    username: string;
    fullName: string;
    avatarUrl: null;
  };
  likesCount: number;
  commentsCount: number;
  viewerHasLiked: boolean;
  viewerHasSaved: boolean;
  createdAt: string;
};
type MockComment = {
  id: string;
  author: MockPost["author"];
  body: string;
  parentId: string | null;
  repliesCount: number;
  createdAt: string;
};
type RequestBody = {
  query: string;
  variables?: {
    username?: string;
    input?: {
      caption?: string | null;
      media: Array<{ publicId: string; type: "IMAGE" | "VIDEO" }>;
    };
    postId?: string;
    id?: string;
    commentId?: string;
    parentId?: string | null;
    body?: string;
  };
};

function makeProfile() {
  return {
    id: alice.id,
    username: "alice",
    fullName: "Alice Example",
    bio: "Hello from Alice",
    avatarUrl: null,
    isPrivate: false,
    postsCount: 0,
    followersCount: 0,
    followingCount: 0,
    viewerFollowStatus: "SELF",
    followsViewer: false,
    viewerIsBlocking: false,
  };
}

async function mockApp(page: Page) {
  const profile = makeProfile();
  const posts: MockPost[] = [];
  const comments: MockComment[] = [];
  let nextPost = 1;
  let nextComment = 1;
  let nextUpload = 1;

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

  await page.route("**/api.cloudinary.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      headers: { "access-control-allow-origin": "http://localhost:3010" },
      json: { public_id: `uploaded-${nextUpload++}` },
    });
  });

  await page.route("http://localhost:4000/graphql", async (route) => {
    const request = route.request().postDataJSON() as RequestBody;
    const { query, variables = {} } = request;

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
        json: { data: { homeFeed: { items: [], nextCursor: null } } },
      });
      return;
    }
    if (query.includes("CurrentProfileSettings")) {
      await route.fulfill({
        status: 200,
        json: { data: { me: profile } },
      });
      return;
    }
    if (query.includes("ProfileByUsername")) {
      await route.fulfill({
        status: 200,
        json: { data: { profile } },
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
    if (query.includes("CreatePost")) {
      const input = variables.input;
      if (!input) throw new Error("CreatePost input was missing.");
      const post: MockPost = {
        id: `post-${nextPost++}`,
        caption: input.caption ?? null,
        media: input.media.map((item) => ({
          publicId: item.publicId,
          url: "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
          type: item.type,
          width: 1,
          height: 1,
          durationSec: null,
        })),
        author: {
          id: alice.id,
          username: "alice",
          fullName: "Alice Example",
          avatarUrl: null,
        },
        likesCount: 0,
        commentsCount: 0,
        viewerHasLiked: false,
        viewerHasSaved: false,
        createdAt: "2026-04-15T12:00:00.000Z",
      };
      posts.unshift(post);
      profile.postsCount = posts.length;
      await route.fulfill({
        status: 200,
        json: { data: { createPost: post } },
      });
      return;
    }
    if (query.includes("ProfilePostGrid")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            userPosts: {
              items: posts,
              nextCursor: null,
            },
          },
        },
      });
      return;
    }
    if (query.includes("PostDetail")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            post: posts.find((item) => item.id === variables.id) ?? null,
          },
        },
      });
      return;
    }
    if (query.includes("LikePost")) {
      const post = posts.find((item) => item.id === variables.postId);
      if (!post) throw new Error("Like target was missing.");
      post.likesCount += 1;
      post.viewerHasLiked = true;
      await route.fulfill({ status: 200, json: { data: { likePost: post } } });
      return;
    }
    if (query.includes("UnlikePost")) {
      const post = posts.find((item) => item.id === variables.postId);
      if (!post) throw new Error("Unlike target was missing.");
      post.likesCount = Math.max(0, post.likesCount - 1);
      post.viewerHasLiked = false;
      await route.fulfill({
        status: 200,
        json: { data: { unlikePost: post } },
      });
      return;
    }
    if (query.includes("SavePost")) {
      const post = posts.find((item) => item.id === variables.postId);
      if (!post) throw new Error("Save target was missing.");
      post.viewerHasSaved = true;
      await route.fulfill({ status: 200, json: { data: { savePost: post } } });
      return;
    }
    if (query.includes("UnsavePost")) {
      const post = posts.find((item) => item.id === variables.postId);
      if (!post) throw new Error("Unsave target was missing.");
      post.viewerHasSaved = false;
      await route.fulfill({
        status: 200,
        json: { data: { unsavePost: post } },
      });
      return;
    }
    if (query.includes("PostComments")) {
      const items = comments.filter((item) => item.parentId === null);
      await route.fulfill({
        status: 200,
        json: { data: { comments: { items, nextCursor: null } } },
      });
      return;
    }
    if (query.includes("PostReplies")) {
      const items = comments.filter(
        (item) => item.parentId === variables.commentId,
      );
      await route.fulfill({
        status: 200,
        json: { data: { replies: { items, nextCursor: null } } },
      });
      return;
    }
    if (query.includes("AddPostComment")) {
      const post = posts.find((item) => item.id === variables.postId);
      if (!post || !variables.body)
        throw new Error("Comment input was missing.");
      const comment: MockComment = {
        id: `comment-${nextComment++}`,
        author: {
          id: alice.id,
          username: "alice",
          fullName: "Alice Example",
          avatarUrl: null,
        },
        body: variables.body,
        parentId: variables.parentId ?? null,
        repliesCount: 0,
        createdAt: "2026-04-15T12:05:00.000Z",
      };
      comments.unshift(comment);
      post.commentsCount += 1;
      if (comment.parentId) {
        const parent = comments.find((item) => item.id === comment.parentId);
        if (parent) parent.repliesCount += 1;
      }
      await route.fulfill({
        status: 200,
        json: { data: { addComment: comment } },
      });
      return;
    }
    if (query.includes("DeletePostComment")) {
      const target = comments.find((item) => item.id === variables.commentId);
      if (target) {
        const removed = new Set([target.id]);
        if (!target.parentId) {
          comments
            .filter((item) => item.parentId === target.id)
            .forEach((item) => removed.add(item.id));
        } else {
          const parent = comments.find((item) => item.id === target.parentId);
          if (parent) parent.repliesCount -= 1;
        }
        const post = posts[0];
        if (post)
          post.commentsCount = Math.max(0, post.commentsCount - removed.size);
        for (let index = comments.length - 1; index >= 0; index -= 1) {
          if (removed.has(comments[index].id)) comments.splice(index, 1);
        }
      }
      await route.fulfill({
        status: 200,
        json: { data: { deleteComment: true } },
      });
      return;
    }
    if (query.includes("DeletePost")) {
      const index = posts.findIndex((item) => item.id === variables.postId);
      if (index >= 0) posts.splice(index, 1);
      profile.postsCount = posts.length;
      await route.fulfill({
        status: 200,
        json: { data: { deletePost: true } },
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

const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

test("creates a post, fills the profile grid, and supports engagement and deletion", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await signIn(page);
  await page.goto("/create");
  const createAccessibility = await new AxeBuilder({ page }).analyze();
  expect(
    createAccessibility.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  await page.getByLabel("Add photos or videos").setInputFiles([
    { name: "first.png", mimeType: "image/png", buffer: tinyPng },
    { name: "second.png", mimeType: "image/png", buffer: tinyPng },
  ]);
  await expect(page.getByText("1. first.png")).toBeVisible();
  await expect(page.getByText("2. second.png")).toBeVisible();
  await page.getByRole("button", { name: "Move second.png earlier" }).click();
  await expect(
    page.getByRole("button", { name: "1. second.png" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove second.png" }).click();
  await expect(page.getByText("2. second.png")).toHaveCount(0);
  await page.getByLabel("Add photos or videos").setInputFiles({
    name: "second.png",
    mimeType: "image/png",
    buffer: tinyPng,
  });
  await expect(page.getByText("2. second.png")).toBeVisible();
  await page.getByLabel("Caption").fill("Hello #baygram @bob");
  await page.getByRole("button", { name: "Share post" }).click();
  await page.waitForURL(/\/p\/post-1$/, { timeout: 20_000 });
  await page.goto("/alice");
  await page
    .getByRole("link", { name: /View \d+ comments on post by @alice/ })
    .click();
  await expect(page).toHaveURL(/\/p\/post-1$/);
  await expect(page.getByRole("link", { name: "#baygram" })).toHaveAttribute(
    "href",
    "/explore/tags/baygram",
  );
  await expect(page.getByRole("link", { name: "@bob" })).toHaveAttribute(
    "href",
    "/bob",
  );
  await expect(page.getByText("1 / 2")).toBeVisible();
  await page.getByRole("button", { name: "Next post media" }).click();
  await expect(page.getByText("2 / 2")).toBeVisible();

  await page
    .getByAltText("Post image 2 of 2")
    .dblclick();
  await expect(
    page.getByRole("button", { name: "Unlike post, 1 like" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Unlike post, 1 like" }).click();
  await expect(
    page.getByRole("button", { name: "Like post, 0 likes" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();
  await page.getByRole("button", { name: "Saved" }).click();
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("status")).toContainText("Post link copied.");

  await page.getByRole("button", { name: "Comment", exact: true }).click();
  await expect(page.getByLabel("Add a comment")).toBeFocused();
  await page.getByLabel("Add a comment").fill("First comment");
  await page.getByRole("button", { name: "Post comment" }).click();
  await expect(page.getByText("First comment")).toBeVisible();
  await page
    .getByRole("button", { name: "Reply", exact: true })
    .first()
    .click();
  await page.getByLabel("Write a reply").fill("Reply to comment");
  await page.getByRole("button", { name: "Reply", exact: true }).last().click();
  await expect(page.getByText("Reply to comment")).toBeVisible();

  await page.getByRole("button", { name: "Delete comment" }).first().click();
  await expect(page.getByText("First comment")).toHaveCount(0);
  await expect(page.getByText("Reply to comment")).toHaveCount(0);

  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(
    accessibility.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  await page.getByRole("button", { name: "Delete post" }).click();
  await page.getByRole("button", { name: "Confirm delete post" }).click();
  await expect(page).toHaveURL(/\/alice$/);
  await expect(page.getByText("No posts yet")).toBeVisible();
});

test("rejects oversized and unsupported files and caps captions at 2200 characters", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/create");

  await page.getByLabel("Add photos or videos").setInputFiles([
    {
      name: "large.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.alloc(10 * 1024 * 1024 + 1),
    },
    {
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not media"),
    },
  ]);
  await expect(
    page.getByRole("alert").getByText(/photos must be 10 MB or smaller/),
  ).toBeVisible();
  await expect(
    page.getByRole("alert").getByText(/choose an image or video file/),
  ).toBeVisible();

  const caption = page.getByLabel("Caption");
  await caption.fill("x".repeat(2200));
  await caption.pressSequentially("x");
  await expect(caption).toHaveValue("x".repeat(2200));
  await expect(page.getByTestId("caption-counter")).toHaveText("2200 / 2200");
});
