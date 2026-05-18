import { bot } from "@/lib/bot";
import { openHomeTab } from "@/lib/slack";
import { getSlackBotInitError } from "@/lib/slackEnv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const bodyText = await request.text();
  const payload = JSON.parse(bodyText);

  if (payload.type === "url_verification") {
    return new Response(payload.challenge, { status: 200 });
  }

  if (payload.type === "event_callback") {
    const { event } = payload;

    if (event.type === "app_home_opened" && !event.bot_id) {
      await openHomeTab(event.user, payload.team_id);
      return new Response("OK", { status: 200 });
    }

    if (!bot) {
      const message = getSlackBotInitError() ?? "Slack bot is not configured.";
      return new Response(message, { status: 503 });
    }

    const handler = bot.webhooks.slack;
    const clonedRequest = new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: bodyText,
    });
    return handler(clonedRequest, {
      waitUntil: (task) => task,
    });
  }

  return new Response("Unsupported Slack event", { status: 400 });
}
