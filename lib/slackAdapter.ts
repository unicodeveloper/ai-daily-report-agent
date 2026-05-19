import { createSlackAdapter } from "@chat-adapter/slack";

declare global {
  // eslint-disable-next-line no-var
  var __slackAdapter: ReturnType<typeof createSlackAdapter> | undefined;
}

function getOrCreateAdapter() {
  if (!globalThis.__slackAdapter) {
    globalThis.__slackAdapter = createSlackAdapter({
      signingSecret: process.env.SLACK_SIGNING_SECRET,
      botToken: process.env.SLACK_BOT_TOKEN,
      clientId: process.env.SLACK_CLIENT_ID,
      clientSecret: process.env.SLACK_CLIENT_SECRET,
      installationKeyPrefix: "slack-deep-research-installation",
      encryptionKey: process.env.SLACK_ENCRYPTION_KEY,
    });
  }
  return globalThis.__slackAdapter;
}

export const slackAdapter = new Proxy({} as ReturnType<typeof createSlackAdapter>, {
  get(_target, prop) {
    const adapter = getOrCreateAdapter();
    const value = Reflect.get(adapter, prop);
    if (typeof value === "function") {
      return value.bind(adapter);
    }
    return value;
  },
});
