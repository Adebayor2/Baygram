import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL: "http://localhost:3010", ...devices["Desktop Chrome"] },
  webServer: {
    command: "npm run dev -- --port 3010",
    url: "http://localhost:3010/",
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      BAYGRAM_E2E: "1",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fe2_test",
      NEXT_PUBLIC_API_URL: "http://localhost:4000/graphql",
      NEXT_PUBLIC_WS_URL: "http://localhost:4000",
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
    },
  },
});
