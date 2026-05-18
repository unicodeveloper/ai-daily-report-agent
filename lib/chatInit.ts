import type { Chat } from "chat";
import { getSlackBotInitError } from "@/lib/slackEnv";

/** Links adapters to Chat state (required before getInstallation / OAuth save). */
export async function ensureBotReady(): Promise<Chat> {
  const { bot } = await import("@/lib/bot");
  if (!bot) {
    throw new Error(getSlackBotInitError() ?? "Slack bot is not configured.");
  }
  await bot.initialize();
  return bot;
}
