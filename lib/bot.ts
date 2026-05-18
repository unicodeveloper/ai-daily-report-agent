import { Chat, toAiMessages } from "chat";
import { createRedisState } from "@chat-adapter/state-redis";
import { ToolLoopAgent } from "ai";
import { tools } from "@/lib/tools";
import { slackAdapter } from "@/lib/slackAdapter";
import { isSlackBotEnabled } from "@/lib/slackEnv";

export const agent = new ToolLoopAgent({
  model: "anthropic/claude-sonnet-4.6",
  instructions: "You are a research assistant in Slack. Use the Valyu deep research tool when the user asks for analysis, data, or competitive intelligence. Keep answers concise, clearly cite sources when available, and format results as markdown when asked.",
  tools,
});

export let bot: Chat | null = null;

if (isSlackBotEnabled()) {
  bot = new Chat({
    userName: "valyu-research-bot",
    adapters: {
      slack: slackAdapter,
    },
    state: createRedisState(),
  });

  bot.onNewMention(async (thread, message) => {
    await thread.subscribe();
    const result = await agent.stream({ prompt: message.text });
    await thread.post(result.fullStream);
  });

  bot.onSubscribedMessage(async (thread) => {
    const allMessages = [];
    for await (const msg of thread.allMessages) {
      allMessages.push(msg);
    }
    const history = await toAiMessages(allMessages);
    const result = await agent.stream({ messages: history });
    await thread.post(result.fullStream);
  });
}
