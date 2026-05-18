export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const clientId = process.env.SLACK_CLIENT_ID;
  const redirectUri = process.env.SLACK_OAUTH_REDIRECT_URI;

  if (!clientId || !redirectUri) {
    return new Response("SLACK_CLIENT_ID and SLACK_OAUTH_REDIRECT_URI must be configured.", { status: 500 });
  }

  const params = new URLSearchParams({
    client_id: clientId,
    scope: [
      "app_mentions:read",
      "chat:write",
      "chat:write.public",
      "channels:read",
      "channels:write",
      "channels:history",
      "groups:read",
      "groups:write",
      "groups:history",
      "im:history",
      "im:read",
      "im:write",
      "mpim:read",
      "mpim:write",
      "mpim:history",
      "users:read",
      "commands",
      "files:write",
    ].join(","),
    redirect_uri: redirectUri,
  });

  const installUrl = `https://slack.com/oauth/v2/authorize?${params.toString()}`;
  return Response.redirect(installUrl, 302);
}
