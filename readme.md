# Slack DeepResearch Agent

A Vercel-powered Slack agent that uses the Vercel AI SDK and Valyu to generate daily deep research reports.

## What this project includes

- Slack bot that responds to `@mentions` and DMs with a research assistant powered by AI SDK + Valyu.
- Configurable daily report settings through Slack App Home / slash command.
- Fallback markdown configuration via `.config/research-config.md` for non-technical setup.
- A scheduled report endpoint at `/api/reports/daily` for 9am delivery.
- Slack manifest in `slack/manifest.json` for app installation.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Add your values:
   - `SLACK_SIGNING_SECRET` (required)
   - `REDIS_URL` (required)
   - Either OAuth install **or** a static bot token:
     - OAuth: `SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `SLACK_OAUTH_REDIRECT_URI`, then install via `/api/slack/install`
     - Static token: `SLACK_BOT_TOKEN` (optional if you use OAuth only)
   - `SLACK_ENCRYPTION_KEY` (optional, recommended for OAuth token storage)
   - `VALYU_API_KEY`
   - `AI_GATEWAY_API_KEY` (required for conversational replies in mentions/DMs — get from [Vercel AI Gateway](https://vercel.com/docs/ai-gateway))
   - Optional: `SLACK_TEAM_ID` (limit daily cron to one workspace), `REPORT_CHANNEL`, `REPORT_QUERY`, `REPORT_USER_ID`

## Install dependencies

```bash
cd /Users/unicodeveloper/source/slackdeepresearchagent
npm install
```

## Local development

```bash
npm run dev
```

Use a tunnel such as `ngrok` to expose your local app during Slack app setup:

```bash
npx ngrok http 3000
```

## Slack app setup

Use the Slack manifest at `slack/manifest.json`.

### Internal install checklist

1. Deploy the app or expose it publicly. For local testing, run:

   ```bash
   npm run dev
   npx ngrok http 3000
   ```

   Then use the public URL from ngrok as `<your-domain>`.

2. Create the Slack app from the manifest:
   - Open https://api.slack.com/apps
   - Choose "Create an app" → "From an app manifest"
   - Replace every `https://your-domain.com` in `slack/manifest.json` with your public URL, then paste the manifest
   - Slash commands belong under `features.slash_commands` (not a top-level `commands` key). The manifest in this repo follows that schema.

3. Configure required URLs in the Slack app settings:
   - Event Subscriptions Request URL: `https://<your-domain>/api/webhooks/slack`
   - Interactivity Request URL: `https://<your-domain>/api/interactions`
   - OAuth Redirect URL: `https://<your-domain>/api/slack/oauth/callback`

4. Install the app to your workspace:
   - Use Slack's "Install to Workspace" button in the app settings,
   - or visit the internal install link after deployment:

     ```
     https://<your-domain>/api/slack/install
     ```

5. Invite the bot to channels and configure the report:
   - Invite the bot: `/invite @Daily Report & DeepResearch AI`
   - Open the app home or run `/valyu-setup`
   - Fill in the report destination, query, category, search type, max results, time, and timezone

6. Confirm the bot can post messages and files to the configured destination.

7. Set up daily scheduling:
   - Use the provided `vercel.json` cron configuration,
   - or call this endpoint from any scheduler:

     ```
     https://<your-deployment>.vercel.app/api/reports/daily
     ```

### Recommended internal install flow

- Use the manifest + manual install path for the fastest internal setup.
- If you deploy the app to a stable URL, share the install link:

  ```
  https://<your-domain>/api/slack/install
  ```

- The app saves workspace tokens in Redis automatically, so you typically do not need to copy bot tokens manually after OAuth installation.

### Required Slack scopes

- `app_mentions:read`
- `chat:write`
- `chat:write.public`
- `channels:read`
- `channels:write`
- `channels:history`
- `groups:read`
- `groups:write`
- `groups:history`
- `im:history`
- `im:read`
- `im:write` (open DM for preview + DM report delivery)
- `mpim:read`
- `mpim:write`
- `mpim:history`
- `users:read`
- `commands`
- `files:write` (uploads the markdown report file)

### After changing scopes

If you add scopes to an existing app:

1. Open https://api.slack.com/apps → your app → **OAuth & Permissions**
2. Add any missing **Bot Token Scopes** (especially `im:write`, `channels:write`, `groups:write`, `mpim:write`, `files:write`)
3. Click **Reinstall to Workspace** (or use `https://<your-domain>/api/slack/install` again)
4. Re-invite the bot to any channels that should receive reports

Without reinstalling, **Preview now** and DM delivery fail with `missing_scope` because `conversations.open` needs `im:write`.

### Enable App Home (required for the Home tab)

If you see `not_enabled` when opening the app Home tab, the Home tab is off in Slack app settings:

1. Open https://api.slack.com/apps → your app → **Features** → **App Home**
2. Under **Show Tabs**, turn on **Home Tab** (required for `views.publish`)
3. Under **Show Tabs**, turn on **Messages Tab** if you want DMs (separate toggle from Home)
4. If you see a **read-only** Messages tab, disable **Allow users to send… read only** (wording varies) so users can type
5. **Save Changes**, then **reinstall** the app to the workspace

New installs from `slack/manifest.json` include both `home_tab_enabled` and `messages_tab_enabled`.

**Messages tab still greyed out in Slack?** The UI only updates after reinstall. Use **OAuth & Permissions → Reinstall to Workspace**, or open `https://<your-domain>/api/slack/install` again. If it persists, open **App Manifest** in the Slack app settings, confirm `app_home.messages_tab_enabled` is `true`, save, and reinstall.

### Configure without `/valyu-setup` (App Home)

You do not need the slash command to configure the bot:

1. In Slack, open the app from the left sidebar (or **Messages** → your app)
2. Open the **Home** tab
3. Click **Configure report** or **Preview now**

If `/valyu-setup` is missing, add it manually: **Features** → **Slash Commands** → create `/valyu-setup` with request URL `https://<your-domain>/api/interactions`, or update the app from the fixed manifest.

## Configure daily reports

### Option 1: Slack configuration

Open the app **Home** tab (recommended) or run `/valyu-setup` and configure:

- report destination: channel or DM
- a long-form Valyu research prompt (supports multiline text)
- category and search type
- maximum source results
- report time and timezone

### Option 2: Markdown fallback config

Edit `.config/research-config.md` and set your report values there.

A long-form prompt is placed in the markdown body below the YAML frontmatter. The body is used as the Valyu research query, so you can write multiple paragraphs of guidance.

## Daily report delivery

A report is generated by calling `/api/reports/daily`.

- Use Vercel cron, an external scheduler, or another scheduler to hit that endpoint at 9am daily.
- If workspaces saved config in Slack (Redis), the cron runs a report for **each** configured team.
- Set `SLACK_TEAM_ID` to run the cron for a single workspace only.
- With no Redis workspace config, the cron falls back to `.config/research-config.md` / env defaults.

Example scheduler URL:

```
https://<your-deployment>.vercel.app/api/reports/daily
```

### Vercel cron configuration

You can configure Vercel to call the daily report endpoint automatically by adding a `vercel.json` file at the repository root. Example:

```
{
   "crons": [
      {
         "path": "/api/reports/daily",
         "schedule": "0 9 * * *",
         "timezone": "UTC"
      }
   ]
}
```

Adjust `schedule` (CRON) and `timezone` as needed, then deploy to Vercel. Make sure the deployment has `SLACK_SIGNING_SECRET`, `REDIS_URL`, `VALYU_API_KEY`, and either OAuth credentials or `SLACK_BOT_TOKEN`.

## How it works

- `app/api/webhooks/slack/route.ts` handles Slack events, including mentions and App Home open events.
- `app/api/interactions/route.ts` handles slash commands, buttons, and modal submissions.
- `lib/bot.ts` routes Slack messages through Chat SDK and an AI Toolkit agent.
- `lib/valyu.ts` calls Valyu DeepResearch and returns a markdown report.
- `lib/report.ts` sends the generated report to Slack.

## Next steps

- Verify Slack OAuth installation via `/api/slack/install` and `SLACK_OAUTH_REDIRECT_URI`.
- Configure a Vercel cron job or scheduler to call `/api/reports/daily` at 9am daily.
- Customize `.config/research-config.md` with a long-form prompt body if you want a non-Slack fallback.
