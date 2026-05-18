/** Returns null when Slack bot handlers can run; otherwise a human-readable error. */
export function getSlackBotInitError(): string | null {
  if (!process.env.SLACK_SIGNING_SECRET) {
    return "SLACK_SIGNING_SECRET is required.";
  }

  if (!process.env.REDIS_URL) {
    return "REDIS_URL is required for OAuth installations, workspace config, and conversation state.";
  }

  const hasBotToken = Boolean(process.env.SLACK_BOT_TOKEN);
  const hasOAuth = Boolean(
    process.env.SLACK_CLIENT_ID &&
      process.env.SLACK_CLIENT_SECRET &&
      process.env.SLACK_OAUTH_REDIRECT_URI,
  );

  if (!hasBotToken && !hasOAuth) {
    return "Set SLACK_BOT_TOKEN, or configure Slack OAuth (SLACK_CLIENT_ID, SLACK_CLIENT_SECRET, SLACK_OAUTH_REDIRECT_URI) and install via /api/slack/install.";
  }

  return null;
}

export function isSlackBotEnabled(): boolean {
  return getSlackBotInitError() === null;
}
