import { defineConfig } from "@playwright/test";

const baseURL = process.env.TEST_URL || "http://127.0.0.1:3389";

export default defineConfig({
  testDir: "./tests",
  ...(process.env.CROSS_BROWSER
    ? {
        projects: (["firefox", "webkit"] as const).map((browserName) => ({
          name: browserName,
          use: { browserName },
        })),
      }
    : {}),
  use: { baseURL, channel: process.env.CHROME_CHANNEL },
  webServer: process.env.TEST_URL
    ? undefined
    : {
        command: "npm start -- --hostname 127.0.0.1 --port 3389",
        url: baseURL,
      },
});
