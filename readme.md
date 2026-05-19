# Daily Report & Research Slack AI Agent

A Slack agent that uses the Vercel AI SDK and Valyu to generate daily deep research reports across multiple channels and DMs.

## What this project includes

- **Multiple reports per workspace** — configure different research topics, channels, and schedules for each report.
- Report management dashboard on the Slack App Home tab (add, edit, pause, delete reports).
- A scheduled report endpoint at `/api/reports/daily` for automated delivery.
- Slack manifest in `slack/manifest.json` for app installation.
- Multi-workspace support — one deployment can serve multiple Slack teams.
- Slack bot that responds to `@mentions` and DMs with a research assistant powered by AI SDK + Valyu.


## Prerequisites

- **Node.js 18+** (required by Next.js 14 and the AI SDK)
- **Redis instance** — for OAuth token storage, workspace config, and conversation state. Use Upstash, Redis Cloud, or a self-hosted instance.
- **Valyu API key** — get from [valyu.ai](https://valyu.ai)
- **Vercel AI Gateway API key** — required for conversational replies. Create at [Vercel AI Gateway](https://vercel.com/docs/ai-gateway)
- **Slack workspace** with admin permissions to create and install apps

## Setup

1. Copy `.env.example` to `.env.local`.
2. Add your values:

   | Variable | Required | Description |
   |---|---|---|
   | `SLACK_SIGNING_SECRET` | Yes | From Slack app settings → Basic Information |
   | `REDIS_URL` | Yes | Redis connection string (e.g. `redis://localhost:6379` or Upstash URL) |
   | `SLACK_BOT_TOKEN` | See below | Static bot token (`xoxb-...`). Use this **or** OAuth, not both |
   | `SLACK_CLIENT_ID` | See below | OAuth install. Required with `SLACK_CLIENT_SECRET` and `SLACK_OAUTH_REDIRECT_URI` |
   | `SLACK_CLIENT_SECRET` | See below | OAuth install |
   | `SLACK_OAUTH_REDIRECT_URI` | See below | OAuth callback URL, e.g. `https://your-domain.com/api/slack/oauth/callback` |
   | `SLACK_ENCRYPTION_KEY` | Recommended | Base64-encoded 32-byte key. Encrypts OAuth tokens stored in Redis |
   | `VALYU_API_KEY` | No (Quick Install) / Yes (Internal) | Valyu DeepResearch API key. Optional for Quick Install — users configure their own key in the App Home. Required for internal/self-hosted installs. |
   | `AI_GATEWAY_API_KEY` | Yes | Vercel AI Gateway key — required for @mentions and DM chat |
   | `SLACK_TEAM_ID` | No | Limit daily cron to one workspace. Omit to run for all configured teams |
   | `REPORT_CHANNEL` | No | Fallback channel for markdown config (default: `#general`) |
   | `REPORT_QUERY` | No | Fallback query for markdown config |
   | `REPORT_USER_ID` | No | Slack user ID for DM delivery when using markdown fallback |
   | `FORCE_REPORT_RUN` | No | Set to `true` to bypass time-window checks and run immediately |

## Install dependencies

```bash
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

Use the ngrok URL (e.g. `https://abc123.ngrok-free.app`) as `<your-domain>` in all Slack configuration.

## Slack app setup

Use the Slack manifest at `slack/manifest.json`.

### Internal install checklist

1. **Deploy or expose the app publicly.** For local testing:

   ```bash
   npm run dev
   npx ngrok http 3000
   ```

2. **Create the Slack app from the manifest:**
   - Open https://api.slack.com/apps
   - Choose "Create an app" → "From an app manifest"
   - Replace every `https://your-domain.com` in `slack/manifest.json` with your public URL, then paste the manifest

3. **Configure required URLs** in the Slack app settings:
   - Event Subscriptions Request URL: `https://<your-domain>/api/webhooks/slack`
   - Interactivity Request URL: `https://<your-domain>/api/interactions`
   - OAuth Redirect URL: `https://<your-domain>/api/slack/oauth/callback`

4. **Install the app to your workspace:**
   - Use Slack's "Install to Workspace" button in the app settings, **or**
   - Visit `https://<your-domain>/api/slack/install`

5. **Invite the bot to channels:**
   - Invite: `/invite @Daily Report & DeepResearch AI`

6. **Configure reports via the Home tab:**
   - Open the app Home tab
   - Click **+ Add Report** to create your first report
   - Each report has its own channel, query, schedule, and mode

7. **Confirm the bot can post messages and files** to each configured destination.

8. **Set up daily scheduling:**
   - Use the `vercel.json` cron configuration (see below), **or**
   - Call from any scheduler (Cron-job.org, GitHub Actions, etc.):

     ```
     https://<your-deployment>.vercel.app/api/reports/daily
     ```

### QUICK INSTALL (No Code Required)

For non-technical users who want to get started in under 2 minutes — no deployment, no Slack app creation, no configuration files.

1. **Install to your workspace** — visit `https://<your-domain>/api/slack/install` (or click "Add to Slack" on the app's landing page). This opens Slack's authorization screen. Click **Allow**. That's it — the app is now in your workspace.

2. **Open the App Home tab** — in Slack, find the app in your left sidebar (or search for it) and open the **Home** tab.

3. **Configure your Valyu API key** — you will see a warning that a Valyu API key is required. Click **Configure Valyu API Key**, paste your key from [valyu.ai](https://valyu.ai), and click **Save**.

4. **Add your first report** — click **+ Add Report** on the Home tab. Fill in your research query, choose a destination channel, set a schedule, and click **Create**.

5. **Done** — the bot will deliver reports on schedule. You can add more reports, edit, pause, or delete them anytime from the Home tab.

> **Note:** You bring your own Valyu API key. Each workspace uses its own key, so you only pay for your own research usage. The app hosting is provided as a service.

### RECOMMENDED INTERNAL INSTALL FLOW

- Use the manifest + manual install path for the fastest setup.
- If you deploy to a stable URL, share the install link: `https://<your-domain>/api/slack/install`
- The app saves workspace tokens in Redis automatically — you do not need to copy bot tokens manually after OAuth installation.

### Required Slack scopes

| Scope | Purpose |
|---|---|
| `app_mentions:read` | Detect @mentions |
| `chat:write` | Send messages |
| `chat:write.public` | Send messages to channels the bot isn't in |
| `channels:read` | List and resolve public channels |
| `channels:write` | Invite bot to channels |
| `channels:history` | Read channel message history |
| `groups:read` | List private channels |
| `groups:write` | Post to private channels |
| `groups:history` | Read private channel history |
| `im:history` | Read DM history |
| `im:read` | Access DMs |
| `im:write` | Open DMs (required for preview + DM delivery) |
| `mpim:read` | Read group DMs |
| `mpim:write` | Post to group DMs |
| `mpim:history` | Read group DM history |
| `users:read` | Read user profiles (timezone lookup) |
| `commands` | Slash commands |
| `files:write` | Upload markdown + PDF report files |

### After changing scopes

If you add scopes to an existing app:

1. Open https://api.slack.com/apps → your app → **OAuth & Permissions**
2. Add any missing **Bot Token Scopes** (especially `im:write`, `channels:write`, `groups:write`, `mpim:write`, `files:write`)
3. Click **Reinstall to Workspace** (or use `https://<your-domain>/api/slack/install` again)
4. Re-invite the bot to any channels that should receive reports

Without reinstalling, **Preview now** and DM delivery fail with `missing_scope` because `conversations.open` needs `im:write`.

### Enable App Home (required for the Home tab)

If you see `not_enabled` when opening the app Home tab:

1. Open https://api.slack.com/apps → your app → **Features** → **App Home**
2. Under **Show Tabs**, turn on **Home Tab** (required for `views.publish`)
3. Under **Show Tabs**, turn on **Messages Tab** if you want DMs
4. If you see a **read-only** Messages tab, disable **Allow users to send… read only** so users can type
5. **Save Changes**, then **reinstall** the app

New installs from `slack/manifest.json` include both `home_tab_enabled` and `messages_tab_enabled`.

**Messages tab still greyed out?** The UI only updates after reinstall. Use **OAuth & Permissions → Reinstall to Workspace**, or open `https://<your-domain>/api/slack/install` again.

## Manage reports

All report management happens through the **App Home tab**:

1. In Slack, open the app from the left sidebar (or **Messages** → your app)
2. Open the **Home** tab
3. You will see a dashboard of all configured reports

### Adding a report

Click **+ Add Report** to open the configuration modal:

| Setting | Description |
|---|---|
| **Report destination** | Channel or direct message |
| **Channel** | Select the target channel (when delivery is set to Channel) |
| **Research prompt** | Long-form prompt (multiline). This is the query sent to Valyu DeepResearch |
| **Report title** | Custom title for Slack notifications and file names (optional) |
| **Mode** | Research depth: `fast`, `standard`, `lite`, `heavy`, or `max` |
| **Daily report time** | Time in `HH:MM` format (24-hour) |
| **Timezone** | IANA timezone (e.g. `America/New_York`, `Europe/London`, `UTC`) |
| **Use Slack timezone** | Checkbox to auto-detect timezone from the configuring user's Slack profile |

### Managing existing reports

Each report on the Home tab shows its status, query preview, destination, schedule, and mode. Use the overflow menu (**⋯**) on each report to:

- **Edit** — reopen the configuration modal pre-filled with the report's current settings
- **Pause / Resume** — temporarily disable or re-enable the report without deleting it. Paused reports are skipped by the cron scheduler.
- **Delete** — permanently remove the report (requires confirmation)

### Markdown fallback config

Edit `.config/research-config.md`. The YAML frontmatter contains settings; the markdown body is the research query.

```yaml
---
deliveryType: channel
channelId: "#general"
reportTime: "09:00"
timezone: "UTC"
mode: "heavy"
---

Your multi-paragraph research prompt goes here...
```

| Frontmatter key | Values | Default |
|---|---|---|
| `deliveryType` | `channel`, `dm` | `channel` |
| `channelId` | Channel name (`#general`) or ID | `#general` |
| `reportTime` | `HH:MM` (24-hour) | `09:00` |
| `timezone` | IANA timezone | `UTC` |
| `mode` | `fast`, `standard`, `lite`, `heavy`, `max` | `standard` |
| `query` | Short query (overrides body) | — |
| `searchType` | `all`, `web`, `proprietary` | `all` |
| `maxNumResults` | Number (max 8 for preview) | `8` |

A long-form prompt in the markdown body is preferred — you can write multiple paragraphs of guidance for the research.

## Daily report delivery

A report is generated by calling `/api/reports/daily` (accepts GET or POST).

- The cron iterates all workspaces and all active (non-paused) reports, running each report whose scheduled time is due.
- Each report runs independently with its own query, channel, schedule, and mode.
- Set `SLACK_TEAM_ID` to run the cron for a single workspace only.
- With no Redis workspace config, the cron falls back to `.config/research-config.md` / env defaults.
- Set `FORCE_REPORT_RUN=true` to bypass the time-window check and run immediately (useful for testing).

### How reports appear in Slack

When a report is ready, the bot posts to the configured channel or DM:

1. **Parent message** — "Your [Report Title] report is ready."
2. **Thread reply** — Key findings (top 4 bullets) and a summary excerpt
3. **Thread attachment** — Full PDF report file (`.pdf`), if generated

If a PDF URL is available but not downloadable, a link is posted in the thread instead.

### Vercel cron configuration

Configure Vercel to call the daily report endpoint automatically with `vercel.json`:

```json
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

Adjust `schedule` (CRON expression) and `timezone` as needed, then deploy to Vercel.

> **Note:** Vercel cron requires a Pro or Enterprise plan. For Hobby plans, use an external scheduler (Cron-job.org, GitHub Actions, etc.) to hit the endpoint.

Make sure the deployment has `SLACK_SIGNING_SECRET`, `REDIS_URL`, `VALYU_API_KEY`, and either OAuth credentials or `SLACK_BOT_TOKEN`.

## Conversational agent

Beyond scheduled reports, the bot works as an interactive research assistant:

- **@mention** the bot in any channel — it replies with research using the Valyu deep research tool
- **DM** the bot directly — starts a conversation with research capabilities
- **Thread replies** — subscribing to a thread preserves conversation context across messages

The agent uses Claude Sonnet 4.6 via Vercel AI Gateway and has access to a `deepResearch` tool that runs Valyu queries on demand.

### Research modes

| Mode | Speed | Depth | Best for |
|---|---|---|---|
| `fast` | ~1-2 min | Light | Quick fact checks, surface-level topics |
| `standard` | ~3-5 min | Moderate | General competitive intelligence |
| `lite` | ~2-3 min | Light-Moderate | Brief overviews |
| `heavy` | ~5-10 min | Deep | Comprehensive analysis, multi-source research |
| `max` | ~10-15 min | Maximum | In-depth strategic reports |

The scheduled report lead time adjusts automatically: standard mode starts 30 minutes before the scheduled time; other modes start 10 minutes before.

## Multi-workspace and multi-report support

One deployment can serve multiple Slack workspaces, each with multiple reports:

- Each workspace stores its own set of reports in Redis (keyed by team ID)
- Each report has its own channel, query, schedule, mode, and pause state
- The daily cron iterates all workspaces → all active reports → runs those whose scheduled time is due
- OAuth installations are isolated per workspace — tokens are encrypted and stored separately
- Use `SLACK_TEAM_ID` to restrict the cron to a single workspace

## Troubleshooting

| Problem | Solution |
|---|---|
| `Valyu API key not configured` | Open the App Home tab and click "Configure Valyu API Key" to enter your key |
| `Slack bot is not configured` | Check `SLACK_SIGNING_SECRET`, `REDIS_URL`, and either `SLACK_BOT_TOKEN` or OAuth credentials |
| `VALYU_API_KEY is required` | Set `VALYU_API_KEY` in your environment |
| `Set a valid AI_GATEWAY_API_KEY` | Create an AI Gateway key at [vercel.com/docs/ai-gateway](https://vercel.com/docs/ai-gateway) |
| `not_enabled` on Home tab | Enable Home Tab in Slack app settings → Features → App Home, then reinstall |
| `missing_scope` on preview/DM | Add `im:write` scope, then reinstall the app |
| Messages tab is read-only | Disable "Allow users to send… read only" in App Home settings, then reinstall |
| Bot can't post to channel | Invite the bot with `/invite @BotName` in that channel |
| `Could not resolve Slack channel` | Check the channel name/ID in config. The bot must be a member of the channel |
| Cron runs but no report delivered | Check the scheduled time and timezone match your expectations. Use `FORCE_REPORT_RUN=true` to test |
| Reports for wrong teams | Remove old configs from Redis or set `SLACK_TEAM_ID` to target one workspace |
| No reports showing on Home tab | Click **+ Add Report** to create your first report |

## How it works

| File | Purpose |
|---|---|
| `app/api/webhooks/slack/route.ts` | Slack event handler (mentions, app_home_opened, message.im) |
| `app/api/interactions/route.ts` | Slash commands, buttons, modal submissions (add/edit/delete/pause reports) |
| `app/api/reports/daily/route.ts` | Cron-triggered scheduled report endpoint |
| `app/api/slack/install/route.ts` | OAuth install flow redirect |
| `app/api/slack/oauth/callback/route.ts` | OAuth callback handler |
| `lib/bot.ts` | Chat SDK instance with Redis state; handles mentions, DMs, threads |
| `lib/agent.ts` | ToolLoopAgent (Claude Sonnet 4.6) with Valyu research tool |
| `lib/valyu.ts` | Valyu DeepResearch API — creates tasks, waits, downloads PDF |
| `lib/report.ts` | Scheduling logic, timezone handling, iterates all reports per team |
| `lib/slack.ts` | Home tab dashboard, config/delete modals, report posting (threaded messages + file uploads) |
| `lib/storage.ts` | Redis persistence for per-team report configs (add, get, update, delete, list) |
| `lib/config.ts` | Markdown config file parser (`.config/research-config.md`) |
| `lib/tools.ts` | AI SDK tool definition wrapping Valyu deep research |
| `lib/slackAdapter.ts` | Chat SDK Slack adapter configuration |
| `lib/chatInit.ts` | Bot initialization helper |
| `lib/slackEnv.ts` | Environment validation |

## Next steps

- Verify Slack OAuth installation via `/api/slack/install` and `SLACK_OAUTH_REDIRECT_URI`.
- Configure a Vercel cron job or scheduler to call `/api/reports/daily` at your preferred time.
- Open the Home tab and add multiple reports for different channels and topics.
- Customize `.config/research-config.md` with a long-form prompt body if you want a non-Slack fallback.
- Experiment with different research modes (`fast`, `heavy`, `max`) to balance speed vs. depth.
