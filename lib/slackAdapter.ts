import { createSlackAdapter } from "@chat-adapter/slack";

export const slackAdapter = createSlackAdapter({
  signingSecret: process.env.SLACK_SIGNING_SECRET,
  botToken: process.env.SLACK_BOT_TOKEN,
  clientId: process.env.SLACK_CLIENT_ID,
  clientSecret: process.env.SLACK_CLIENT_SECRET,
  installationKeyPrefix: "slack-deep-research-installation",
  encryptionKey: process.env.SLACK_ENCRYPTION_KEY,
});
