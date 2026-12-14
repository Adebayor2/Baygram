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

type MockProfile = {
  id: string;
  username: string;
  fullName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  isPrivate: boolean;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  viewerFollowStatus: "SELF" | "NONE" | "REQUESTED" | "FOLLOWING";
  followsViewer: boolean;
  viewerIsBlocking: boolean;
};

const emptyProfile = (username: string, id: string): MockProfile => ({
  id,
  username,
  fullName: username === "alice" ? "Alice Example" : "Bob Example",
  bio: username === "alice" ? "Hello from Alice" : "A public profile",
  avatarUrl: null,
  isPrivate: false,
  postsCount: 0,
  followersCount: username === "bob" ? 2 : 0,
  followingCount: 0,
  viewerFollowStatus: username === "alice" ? "SELF" : "NONE",
  followsViewer: false,
  viewerIsBlocking: false,
});

async function mockApp(
  page: Page,
  options: { privateProfile?: boolean; hiddenProfile?: boolean } = {},
) {
  const currentProfile = emptyProfile("alice", alice.id);
  const viewedProfile = emptyProfile(
    options.privateProfile ? "carol" : "bob",
    options.privateProfile
      ? "c3333333-122b-11e1-b85c-61cd3cbb3210"
      : "b2222222-122b-11e1-b85c-61cd3cbb3210",
  );
  if (options.privateProfile) {
    viewedProfile.isPrivate = true;
  }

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
    const body = route.request().postDataJSON() as {
      query: string;
      variables?: Record<string, unknown>;
    };
    const query = body.query;
    if (query.includes("CurrentProfileSettings")) {
      await route.fulfill({
        status: 200,
        json: { data: { me: currentProfile } },
      });
      return;
    }
    if (query.includes("ProfileByUsername")) {
      const username = String(body.variables?.username ?? "");
      const profile =
        options.hiddenProfile && username === viewedProfile.username
          ? null
          : username === currentProfile.username
            ? currentProfile
            : username === viewedProfile.username
              ? viewedProfile
              : null;
      await route.fulfill({ status: 200, json: { data: { profile } } });
      return;
    }
    if (query.includes("ProfilePostGrid")) {
      await route.fulfill({
        status: 200,
        json: { data: { userPosts: { items: [], nextCursor: null } } },
      });
      return;
    }
    if (query.includes("ProfileFollowers")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            followers: {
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
    if (query.includes("ProfileFollowing")) {
      await route.fulfill({
        status: 200,
        json: { data: { following: { items: [], nextCursor: null } } },
      });
      return;
    }
    if (query.includes("FollowProfile")) {
      viewedProfile.viewerFollowStatus = viewedProfile.isPrivate
        ? "REQUESTED"
        : "FOLLOWING";
      if (!viewedProfile.isPrivate) viewedProfile.followersCount += 1;
      await route.fulfill({
        status: 200,
        json: { data: { follow: viewedProfile } },
      });
      return;
    }
    if (query.includes("UnfollowProfile")) {
      if (viewedProfile.viewerFollowStatus === "FOLLOWING") {
        viewedProfile.followersCount = Math.max(
          0,
          viewedProfile.followersCount - 1,
        );
      }
      viewedProfile.viewerFollowStatus = "NONE";
      await route.fulfill({
        status: 200,
        json: { data: { unfollow: viewedProfile } },
      });
      return;
    }
    if (query.includes("BlockProfile")) {
      viewedProfile.viewerIsBlocking = true;
      viewedProfile.viewerFollowStatus = "NONE";
      await route.fulfill({
        status: 200,
        json: { data: { block: viewedProfile } },
      });
      return;
    }
    if (query.includes("UnblockProfile")) {
      viewedProfile.viewerIsBlocking = false;
      await route.fulfill({
        status: 200,
        json: { data: { unblock: viewedProfile } },
      });
      return;
    }
    if (query.includes("UpdateProfileFields")) {
      const input = body.variables?.input as Partial<MockProfile>;
      Object.assign(currentProfile, input);
      await route.fulfill({
        status: 200,
        json: { data: { updateProfile: currentProfile } },
      });
      return;
    }
    if (query.includes("AvatarUploadSignature")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            createUploadSignature: {
              cloudName: "test-cloud",
              apiKey: "test-api-key",
              timestamp: 1,
              folder: `social/${alice.id}/avatar`,
              signature: "test-signature",
              resourceType: "image",
              uploadUrl:
                "https://api.cloudinary.com/v1_1/test-cloud/image/upload",
            },
          },
        },
      });
      return;
    }
    if (query.includes("VapidPublicKey")) {
      await route.fulfill({
        status: 200,
        json: { data: { vapidPublicKey: "BA==" } },
      });
      return;
    }
    if (query.includes("RegisterPushSubscription")) {
      await route.fulfill({
        status: 200,
        json: { data: { registerPushSubscription: true } },
      });
      return;
    }
    if (query.includes("UnregisterPushSubscription")) {
      await route.fulfill({
        status: 200,
        json: { data: { unregisterPushSubscription: true } },
      });
      return;
    }
    if (query.includes("SetProfileAvatar")) {
      currentProfile.avatarUrl =
        "https://res.cloudinary.com/test-cloud/image/upload/avatar.png";
      await route.fulfill({
        status: 200,
        json: { data: { setAvatar: currentProfile } },
      });
      return;
    }
    if (query.includes("RemoveProfileAvatar")) {
      currentProfile.avatarUrl = null;
      await route.fulfill({
        status: 200,
        json: { data: { removeAvatar: currentProfile } },
      });
      return;
    }
    await route.fulfill({
      status: 200,
      json: {
        data: {
          me: {
            id: alice.id,
            username: currentProfile.username,
            fullName: currentProfile.fullName,
            avatarUrl: currentProfile.avatarUrl,
          },
        },
      },
    });
  });

  await page.route("https://api.cloudinary.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      json: { public_id: `social/${alice.id}/avatar/profile-photo` },
    });
  });
}

async function signIn(
  page: Page,
  options?: { privateProfile?: boolean; hiddenProfile?: boolean },
) {
  await mockApp(page, options);
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Correct123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/feed");
}

test("profile follows update optimistically and follower lists open", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/bob");
  await expect(page.getByRole("heading", { name: "@bob" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start voice call with @bob" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start video call with @bob" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Follow @bob" }).click();
  await expect(page.getByRole("button", { name: "Unfollow @bob" })).toHaveText(
    "Following",
  );
  await expect(page.getByRole("button", { name: "3 followers" })).toBeVisible();

  await page.getByRole("button", { name: "Unfollow @bob" }).click();
  await expect(page.getByRole("button", { name: "Follow @bob" })).toHaveText(
    "Follow",
  );
  await expect(page.getByRole("button", { name: "2 followers" })).toBeVisible();

  await page.getByRole("button", { name: "2 followers" }).click();
  const sheet = page.getByRole("dialog", { name: "Followers" });
  await expect(sheet).toBeVisible();
  await expect(
    sheet.getByRole("link", { name: /Alice Example/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close dialog" }).click();

  await page.getByRole("button", { name: "Profile options" }).click();
  await page.getByRole("button", { name: "Block @bob" }).click();
  await page.getByRole("button", { name: "Block", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("@bob was blocked.");
  await expect(page.getByRole("button", { name: "Follow @bob" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Profile options" }).click();
  await page.getByRole("button", { name: "Unblock @bob" }).click();
  await expect(page.getByRole("status")).toContainText("@bob was unblocked.");
  await expect(page.getByRole("button", { name: "Follow @bob" })).toBeVisible();
});

test("profiles hidden by a block render the not-found state", async ({
  page,
}) => {
  await signIn(page, { hiddenProfile: true });
  await page.goto("/bob");
  await expect(
    page.getByRole("heading", { name: "This page isn’t here" }),
  ).toBeVisible();
});

test("private profiles show the request and lock state", async ({ page }) => {
  await signIn(page, { privateProfile: true });
  await page.goto("/carol");
  await expect(page.getByText("Private", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "This account is private" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Follow @carol" }).click();
  await expect(
    page.getByRole("button", { name: "Cancel follow request to @carol" }),
  ).toHaveText("Requested");
  await expect(
    page.getByText("Your follow request is waiting for approval."),
  ).toBeVisible();
});

test("profile settings save bio and username changes navigate to the new URL", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings");
  await expect(page.getByLabel("Bio")).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(
    accessibility.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
  const bio = page.getByLabel("Bio");
  await bio.fill("A new profile bio");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Profile changes saved.",
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByLabel("Bio")).toHaveValue("A new profile bio");

  await page.getByLabel("Username").fill("alice_new");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page).toHaveURL("/alice_new");
});

test("profile photo uploads through the signed Cloudinary flow", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings");
  await page.locator("#profile-photo").setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from("test image"),
  });
  await expect(page.getByRole("status")).toContainText(
    "Profile photo updated.",
  );
  await expect(page.getByRole("progressbar")).toHaveAttribute("value", "100");
  await expect(
    page
      .getByRole("region", { name: "Profile photo" })
      .getByRole("img", { name: "Alice Example’s avatar" }),
  ).toBeVisible();
});

test("settings explain when push notifications are unavailable", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/settings");
  await expect(
    page.getByRole("heading", { name: "Push notifications" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Push notifications are available when BayGram is served as a production app.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Enable push notifications" }),
  ).toHaveCount(0);
});

test("push settings register and remove a browser subscription", async ({
  page,
}) => {
  await page.context().grantPermissions(["notifications"], {
    origin: "http://localhost:3010",
  });
  await page.addInitScript(() => {
    const serviceWorker = navigator.serviceWorker;
    if (!serviceWorker) return;

    let activeSubscription: {
      endpoint: string;
      getKey: (name: string) => ArrayBuffer;
      unsubscribe: () => Promise<boolean>;
    } | null = null;
    const subscription = {
      endpoint: "https://push.invalid/fe11-test",
      getKey: () => new Uint8Array([1, 2, 3]).buffer,
      unsubscribe: async () => {
        activeSubscription = null;
        return true;
      },
    };
    const registration = {
      pushManager: {
        getSubscription: async () => activeSubscription,
        subscribe: async () => {
          activeSubscription = subscription;
          return subscription;
        },
      },
    };
    Object.defineProperty(serviceWorker, "getRegistration", {
      configurable: true,
      value: async () => registration,
    });
  });

  await signIn(page);
  await page.goto("/settings");
  await page.getByRole("button", { name: "Enable push notifications" }).click();
  await expect(
    page.getByRole("button", { name: "Disable push notifications" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "Push notifications enabled on this device.",
  );
  await page
    .getByRole("button", { name: "Disable push notifications" })
    .click();
  await expect(
    page.getByRole("button", { name: "Enable push notifications" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "Push notifications disabled on this device.",
  );
});

test("profile view has no horizontal overflow or serious accessibility violations", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/bob");
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  }
  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});
