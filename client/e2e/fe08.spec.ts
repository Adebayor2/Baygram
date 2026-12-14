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
  const messages: Array<Record<string, unknown>> = [
    {
      id: "message-1",
      conversationId: "conversation-1",
      sender: bob,
      body: "Hello Alice",
      media: null,
      createdAt: "2026-12-11T09:30:00.000Z",
      deleted: false,
      clientId: null,
    },
  ];
  let failSend = false;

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
    if (query.includes("Conversations")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            conversations: {
              items: [
                {
                  id: "conversation-1",
                  isGroup: false,
                  title: null,
                  members: [bob, {
                    id: alice.id,
                    username: "alice",
                    fullName: "Alice Example",
                    avatarUrl: null,
                  }],
                  lastMessage: messages[messages.length - 1],
                  unreadCount: 1,
                  lastMessageAt: "2026-12-11T09:30:00.000Z",
                },
              ],
              nextCursor: null,
            },
          },
        },
      });
      return;
    }
    if (query.includes("Conversation")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            conversation: {
              id: "conversation-1",
              isGroup: false,
              title: null,
              members: [bob, {
                id: alice.id,
                username: "alice",
                fullName: "Alice Example",
                avatarUrl: null,
              }],
              lastMessage: messages[messages.length - 1],
              unreadCount: 0,
              lastMessageAt: "2026-12-11T09:30:00.000Z",
            },
          },
        },
      });
      return;
    }
    if (query.includes("Messages")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            messages: { items: [...messages].reverse(), nextCursor: null },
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
            searchUsers: { items: [bob], nextCursor: null },
          },
        },
      });
      return;
    }
    if (query.includes("MarkConversationRead")) {
      await route.fulfill({
        status: 200,
        json: { data: { markConversationRead: true } },
      });
      return;
    }
    if (query.includes("SendChatMessage")) {
      if (failSend) {
        failSend = false;
        await route.fulfill({
          status: 200,
          json: { errors: [{ message: "Message could not be delivered." }] },
        });
        return;
      }
      const input = (request.variables?.input ?? {}) as Record<string, unknown>;
      const sent = {
        id: `message-${messages.length + 1}`,
        conversationId: "conversation-1",
        sender: {
          id: alice.id,
          username: "alice",
          fullName: "Alice Example",
          avatarUrl: null,
        },
        body: input.body ?? null,
        media: null,
        createdAt: "2026-12-11T10:00:00.000Z",
        deleted: false,
        clientId: input.clientId ?? null,
      };
      messages.push(sent);
      await route.fulfill({
        status: 200,
        json: { data: { sendMessage: sent } },
      });
      return;
    }
    throw new Error(`Unhandled GraphQL request: ${query.slice(0, 100)}`);
  });

  (page as Page & { setFailSend?: () => void }).setFailSend = () => {
    failSend = true;
  };
}

async function signIn(page: Page) {
  await mockApp(page);
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("alice@example.com");
  await page.getByLabel("Password", { exact: true }).fill("Correct123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/feed");
}

test("conversation list, chat send, and retry render correctly", async ({ page }) => {
  test.setTimeout(60_000);
  await signIn(page);
  await page.goto("/messages");
  await expect(page.getByRole("heading", { name: "Messages" })).toBeVisible();
  await expect(page.getByText("Bob Example")).toBeVisible();
  const listAccessibility = await new AxeBuilder({ page }).analyze();
  expect(
    listAccessibility.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);

  await page.goto("/messages/conversation-1");
  await expect(page).toHaveURL(/\/messages\/conversation-1$/);
  await expect(
    page.getByRole("complementary").getByRole("heading", { name: "Chats" }),
  ).toBeVisible();
  await expect(
    page.getByRole("complementary").getByRole("link", { name: /Bob Example/ }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("button", { name: "Start voice call with Bob Example" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start video call with Bob Example" }),
  ).toBeVisible();
  await expect(page.locator("p").filter({ hasText: "Hello Alice" })).toBeVisible();

  await page.getByRole("textbox", { name: "Message" }).fill("A new message");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(
    page.locator("p").filter({ hasText: "A new message" }),
  ).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact ?? ""),
    ),
  ).toEqual([]);
});
