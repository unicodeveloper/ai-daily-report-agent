import { ToolLoopAgent } from "ai";
import { gateway } from "@ai-sdk/gateway";
import { tools } from "@/lib/tools";

const PLACEHOLDER_GATEWAY_KEY = "your-ai-gateway-api-key";

export function assertGatewayConfigured() {
  const apiKey = process.env.AI_GATEWAY_API_KEY?.trim();
  if (!apiKey || apiKey === PLACEHOLDER_GATEWAY_KEY) {
    throw new Error(
      "Set a valid AI_GATEWAY_API_KEY in .env.local. Get a key from the Vercel dashboard (AI Gateway) or see https://ai-sdk.dev/docs/ai-sdk-core/gateway",
    );
  }
}

export const agent = new ToolLoopAgent({
  model: gateway("anthropic/claude-sonnet-4.6"),
  instructions:
    "You are a research assistant in Slack. Use the Valyu deep research tool when the user asks for analysis, data, or competitive intelligence. Keep answers concise, clearly cite sources when available, and format results as markdown when asked.",
  tools,
});

type ThreadLike = {
  post: (content: string) => Promise<unknown>;
};

/** Non-streaming reply — required for Slack DMs (no thread_ts for native streaming). */
export async function postAgentReply(
  thread: ThreadLike,
  input: { prompt: string } | { messages: Awaited<ReturnType<typeof import("chat").toAiMessages>> },
) {
  assertGatewayConfigured();

  const result =
    "messages" in input
      ? await agent.generate({ messages: input.messages })
      : await agent.generate({ prompt: input.prompt });

  await thread.post(result.text);
}
