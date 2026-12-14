import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const accessToken =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjQ3MjA0OTkyMDB9.test-signature";
const people = {
  alice: {
    id: "d9428888-122b-11e1-b85c-61cd3cbb3210",
    username: "alice",
    fullName: "Alice Example",
    email: "alice@example.com",
  },
  bob: {
    id: "b2222222-122b-11e1-b85c-61cd3cbb3210",
    username: "bob",
    fullName: "Bob Example",
    email: "bob@example.com",
  },
};

type TestUser = keyof typeof people;
type MockSocket = { send: (message: string) => void };

function createSocketRelay() {
  const sockets = new Map<TestUser, MockSocket>();
  let callNumber = 0;
  let latestCallId = "";
  let nextInviteError: string | null = null;

  function sendEvent(user: TestUser, event: string, payload: unknown) {
    sockets.get(user)?.send(`42${JSON.stringify([event, payload])}`);
  }

  return {
    sockets,
    attach(page: Page, user: TestUser) {
      return page.routeWebSocket(
        "ws://localhost:4000/socket.io/**",
        (webSocket) => {
          sockets.set(user, { send: (message) => webSocket.send(message) });
          webSocket.send(
            `0${JSON.stringify({
              sid: `socket-${user}`,
              upgrades: [],
              pingInterval: 25000,
              pingTimeout: 20000,
              maxPayload: 1000000,
            })}`,
          );
          webSocket.onMessage((rawMessage) => {
            const message = rawMessage.toString();
            if (message === "2") {
              webSocket.send("3");
              return;
            }
            if (message.startsWith("40")) {
              webSocket.send(`40${JSON.stringify({ sid: `socket-${user}` })}`);
              return;
            }
            if (!message.startsWith("42")) return;
            const eventStart = message.indexOf("[", 2);
            if (eventStart < 0) return;
            const ackId = message.slice(2, eventStart);
            const [event, payload] = JSON.parse(message.slice(eventStart)) as [
              string,
              Record<string, unknown>,
            ];
            if (event === "call:invite") {
              if (nextInviteError) {
                const code = nextInviteError;
                nextInviteError = null;
                webSocket.send(
                  `43${ackId}${JSON.stringify([{ ok: false, code }])}`,
                );
                return;
              }
              const callId = `call-${++callNumber}`;
              latestCallId = callId;
              const target = payload.toUsername as TestUser;
              webSocket.send(
                `43${ackId}${JSON.stringify([{ ok: true, callId }])}`,
              );
              sendEvent(target, "call:incoming", {
                callId,
                from: {
                  username: user,
                  avatarUrl: null,
                },
                type: payload.type,
              });
            } else if (event === "call:accept") {
              sendEvent("alice", "call:accepted", payload);
            } else if (event === "call:reject") {
              sendEvent("alice", "call:rejected", payload);
            } else if (event === "call:cancel") {
              sendEvent("bob", "call:canceled", payload);
            } else if (event === "call:end") {
              sendEvent("alice", "call:ended", payload);
              sendEvent("bob", "call:ended", payload);
            } else if (event.startsWith("webrtc:")) {
              sendEvent(user === "alice" ? "bob" : "alice", event, payload);
            }
          });
        },
      );
    },
    sendEvent,
    get latestCallId() {
      return latestCallId;
    },
    setNextInviteError(code: string) {
      nextInviteError = code;
    },
  };
}

async function mockApp(
  context: BrowserContext,
  user: TestUser,
  relay: ReturnType<typeof createSocketRelay>,
) {
  const page = await context.newPage();
  const person = people[user];
  const other = people[user === "alice" ? "bob" : "alice"];

  await relay.attach(page, user);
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
          user: {
            id: person.id,
            aud: "authenticated",
            role: "authenticated",
            email: person.email,
            app_metadata: { provider: "email", providers: ["email"] },
            user_metadata: {},
            identities: [],
            created_at: "2026-01-01T00:00:00.000Z",
          },
        },
      });
    } else if (path.endsWith("/user")) {
      await route.fulfill({
        status: 200,
        json: { id: person.id, email: person.email },
      });
    } else {
      await route.fulfill({ status: 200, json: {} });
    }
  });

  await page.route("http://localhost:4000/graphql", async (route) => {
    const request = route.request().postDataJSON() as { query: string };
    const query = request.query;
    if (query.includes("CurrentMe")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            me: {
              id: person.id,
              username: person.username,
              fullName: person.fullName,
              avatarUrl: null,
            },
          },
        },
      });
    } else if (query.includes("UnreadNotificationsCount")) {
      await route.fulfill({
        status: 200,
        json: { data: { unreadNotificationsCount: 0 } },
      });
    } else if (query.includes("HomeFeed")) {
      await route.fulfill({
        status: 200,
        json: { data: { homeFeed: { items: [], nextCursor: null } } },
      });
    } else if (query.includes("StoriesTray")) {
      await route.fulfill({ status: 200, json: { data: { storiesTray: [] } } });
    } else if (query.includes("CallIceServers")) {
      await route.fulfill({
        status: 200,
        json: { data: { iceServers: [] } },
      });
    } else if (query.includes("Conversations")) {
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
                  members: [person, other].map((member) => ({
                    id: member.id,
                    username: member.username,
                    fullName: member.fullName,
                    avatarUrl: null,
                  })),
                  lastMessage: null,
                  unreadCount: 0,
                  lastMessageAt: null,
                },
              ],
              nextCursor: null,
            },
          },
        },
      });
    } else if (query.includes("Conversation")) {
      await route.fulfill({
        status: 200,
        json: {
          data: {
            conversation: {
              id: "conversation-1",
              isGroup: false,
              title: null,
              members: [person, other].map((member) => ({
                id: member.id,
                username: member.username,
                fullName: member.fullName,
                avatarUrl: null,
              })),
              lastMessage: null,
              unreadCount: 0,
              lastMessageAt: null,
            },
          },
        },
      });
    } else if (query.includes("Messages")) {
      await route.fulfill({
        status: 200,
        json: { data: { messages: { items: [], nextCursor: null } } },
      });
    } else if (query.includes("MarkConversationRead")) {
      await route.fulfill({
        status: 200,
        json: { data: { markConversationRead: true } },
      });
    } else {
      throw new Error(`Unhandled GraphQL request: ${query.slice(0, 100)}`);
    }
  });

  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill(person.email);
  await page.getByLabel("Password", { exact: true }).fill("Correct123");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL("/feed");
  await page.goto("/messages/conversation-1");
  await expect(
    page.getByRole("button", { name: `Start voice call with ${other.fullName}` }),
  ).toBeVisible();
  return page;
}

test("two users complete audio and video calls with call controls", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const relay = createSocketRelay();
  const aliceContext = await browser.newContext({
    permissions: ["camera", "microphone"],
  });
  const bobContext = await browser.newContext({
    permissions: ["camera", "microphone"],
  });

  try {
    const alicePage = await mockApp(aliceContext, "alice", relay);
    const bobPage = await mockApp(bobContext, "bob", relay);
    await expect.poll(() => relay.sockets.size).toBe(2);

    await alicePage
      .getByRole("button", { name: "Start voice call with Bob Example" })
      .click();
    await expect(bobPage.getByRole("dialog")).toBeVisible();
    await bobPage.getByRole("button", { name: "Accept call" }).click();
    await expect(alicePage.getByRole("status")).toContainText(/\d{2}:\d{2}/, {
      timeout: 45_000,
    });
    await expect(bobPage.getByRole("status")).toContainText(/\d{2}:\d{2}/, {
      timeout: 45_000,
    });
    const accessibility = await new AxeBuilder({ page: alicePage }).analyze();
    expect(
      accessibility.violations.filter((violation) =>
        ["critical", "serious"].includes(violation.impact ?? ""),
      ),
    ).toEqual([]);

    await alicePage.getByRole("button", { name: "Mute microphone" }).click();
    await expect(
      alicePage.getByRole("button", { name: "Unmute microphone" }),
    ).toBeVisible();
    await alicePage.getByRole("button", { name: "End call" }).click();
    await expect(alicePage.getByRole("button", { name: "End call" })).toHaveCount(0);
    await expect(bobPage.getByRole("button", { name: "End call" })).toHaveCount(0);
    await expect(alicePage.getByRole("status")).toHaveCount(0);
    await expect(bobPage.getByRole("status")).toHaveCount(0);

    await alicePage
      .getByRole("button", { name: "Start video call with Bob Example" })
      .click();
    await expect(bobPage.getByRole("dialog")).toBeVisible();
    await bobPage.getByRole("button", { name: "Accept call" }).click();
    await expect(alicePage.getByRole("status")).toContainText(/\d{2}:\d{2}/, {
      timeout: 45_000,
    });
    await expect(bobPage.getByRole("status")).toContainText(/\d{2}:\d{2}/, {
      timeout: 45_000,
    });
    await expect(
      alicePage.locator('video[aria-label="Bob Example video"]'),
    ).toBeVisible();
    await alicePage.getByRole("button", { name: "Turn camera off" }).click();
    await expect(
      alicePage.getByRole("button", { name: "Turn camera on" }),
    ).toBeVisible();
    await bobPage.getByRole("button", { name: "End call" }).click();
    await expect(alicePage.getByRole("status")).toHaveCount(0);
    await expect(bobPage.getByRole("status")).toHaveCount(0);

    await alicePage
      .getByRole("button", { name: "Start voice call with Bob Example" })
      .click();
    await expect(bobPage.getByRole("dialog")).toBeVisible();
    await bobPage.getByRole("button", { name: "Decline call" }).click();
    await expect(alicePage.getByRole("status")).toHaveText(
      "The call was declined.",
    );
    await expect(alicePage.getByRole("status")).toHaveCount(0);

    await alicePage
      .getByRole("button", { name: "Start voice call with Bob Example" })
      .click();
    await expect(bobPage.getByRole("dialog")).toBeVisible();
    const missedCallId = relay.latestCallId;
    relay.sendEvent("alice", "call:missed", { callId: missedCallId });
    relay.sendEvent("bob", "call:missed", { callId: missedCallId });
    await expect(alicePage.getByRole("status")).toHaveText(
      "This call was missed.",
    );
    await expect(bobPage.getByRole("status")).toHaveText(
      "This call was missed.",
    );
    await expect(alicePage.getByRole("status")).toHaveCount(0);
    await expect(bobPage.getByRole("status")).toHaveCount(0);

    relay.setNextInviteError("BUSY");
    await alicePage
      .getByRole("button", { name: "Start voice call with Bob Example" })
      .click();
    await expect(alicePage.getByRole("status")).toContainText(
      "This person is already on another call.",
    );
    await expect(alicePage.getByRole("status")).toHaveCount(0);

    await alicePage.evaluate(() => {
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        configurable: true,
        value: () =>
          Promise.reject(new DOMException("Permission denied", "NotAllowedError")),
      });
    });
    await alicePage
      .getByRole("button", { name: "Start voice call with Bob Example" })
      .click();
    await expect(alicePage.getByRole("status")).toContainText(
      "Allow microphone and camera access to start the call.",
    );
  } finally {
    await aliceContext.close();
    await bobContext.close();
  }
});
