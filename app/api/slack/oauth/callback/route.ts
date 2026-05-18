import { ensureBotReady } from "@/lib/chatInit";
import { slackAdapter } from "@/lib/slackAdapter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const redirectUri = process.env.SLACK_OAUTH_REDIRECT_URI;
  if (!redirectUri) {
    return new Response("SLACK_OAUTH_REDIRECT_URI must be configured.", { status: 500 });
  }

  try {
    await ensureBotReady();
    const result = await slackAdapter.handleOAuthCallback(request, {
      redirectUri,
    });

    return new Response(
      `Slack installation complete for team ${result.teamId}. You can now use the app in that workspace.`,
      { status: 200 },
    );
  } catch (error) {
    return new Response(`OAuth callback failed: ${error instanceof Error ? error.message : String(error)}`, {
      status: 500,
    });
  }
}
