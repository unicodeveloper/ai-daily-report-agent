import { Chat, toAiMessages } from "chat";
import { createRedisState } from "@chat-adapter/state-redis";
import { postAgentReply } from "@/lib/agent";
import { slackAdapter } from "@/lib/slackAdapter";
import { isSlackBotEnabled } from "@/lib/slackEnv";

export { agent } from "@/lib/agent";

export let bot: Chat | null = null;

async function handleAgentMessage(
  thread: { post: (content: string) => Promise<unknown>; subscribe: () => Promise<unknown> },
  run: () => Promise<void>,
) {
  try {
    await run();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong.";
    await thread.post(`Sorry, I couldn't complete that request.\n\n_${message}_`);
  }
}

if (isSlackBotEnabled()) {
  bot = new Chat({
    userName: "valyu-research-bot",
    adapters: {
      slack: slackAdapter,
    },
    state: createRedisState(),
  });

  bot.onNewMention(async (thread, message) => {
    await handleAgentMessage(thread, async () => {
      await thread.subscribe();
      await postAgentReply(thread, { prompt: message.text });
    });
  });

  bot.onDirectMessage(async (thread, message) => {
    await handleAgentMessage(thread, async () => {
      await thread.subscribe();
      await postAgentReply(thread, { prompt: message.text });
    });
  });

  bot.onSubscribedMessage(async (thread) => {
    await handleAgentMessage(thread, async () => {
      const allMessages = [];
      for await (const msg of thread.allMessages) {
        allMessages.push(msg);
      }
      const history = await toAiMessages(allMessages);
      await postAgentReply(thread, { messages: history });
    });
  });
}
