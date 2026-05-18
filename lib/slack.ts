import { WebClient } from "@slack/web-api";
import { ensureBotReady } from "@/lib/chatInit";
import { slackAdapter } from "@/lib/slackAdapter";
import { SlackConfig, loadSlackConfig } from "@/lib/storage";

const defaultClient = process.env.SLACK_BOT_TOKEN ? new WebClient(process.env.SLACK_BOT_TOKEN) : null;

const SLACK_CHANNEL_ID_PATTERN = /^[CG][A-Z0-9]{8,}$/i;

/** Resolves a channel ID (C/G…) or name (#general) to a human-readable label. */
export async function formatChannelReference(
  client: WebClient,
  channelId?: string,
): Promise<string> {
  if (!channelId) {
    return "your configured channel (not set yet — use Configure report)";
  }

  if (channelId.startsWith("#")) {
    return channelId;
  }

  if (!SLACK_CHANNEL_ID_PATTERN.test(channelId)) {
    return channelId;
  }

  try {
    const { channel } = await client.conversations.info({ channel: channelId });
    if (!channel?.name) {
      return channelId;
    }
    return channel.is_private ? `#${channel.name} (private)` : `#${channel.name}`;
  } catch {
    return channelId;
  }
}

/** Resolves #name or channel ID to a channel ID for API calls. */
export async function resolveChannelId(client: WebClient, channelIdOrName: string): Promise<string> {
  if (SLACK_CHANNEL_ID_PATTERN.test(channelIdOrName)) {
    return channelIdOrName;
  }

  const name = channelIdOrName.replace(/^#/, "");
  let cursor: string | undefined;

  do {
    const result = await client.conversations.list({
      types: "public_channel,private_channel",
      limit: 200,
      cursor,
    });
    const match = result.channels?.find((c) => c.name === name);
    if (match?.id) {
      return match.id;
    }
    cursor = result.response_metadata?.next_cursor;
  } while (cursor);

  throw new Error(
    `Could not resolve Slack channel "${channelIdOrName}". Invite the bot to that channel or choose it in Configure report.`,
  );
}

export function buildHomeView(config: SlackConfig | null, destinationLabel?: string): any {
  const summary = config
    ? formatSlackConfigSummary(config, destinationLabel)
    : "No Slack configuration yet. Use the button below to set up your report destination and topic.";
  const activity = config ? formatSlackActivity(config) : "";

  return {
    type: "home",
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*Valyu DeepResearch AI*\nDaily reports, deep research, and Slack assistant configuration.",
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: summary,
        },
      },
      ...(activity
        ? [
            {
              type: "context",
              elements: [{ type: "mrkdwn", text: activity }],
            },
          ]
        : []),
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Configure report" },
            action_id: "open_setup_modal",
            style: "primary",
          },
          {
            type: "button",
            text: { type: "plain_text", text: "Preview now" },
            action_id: "preview_report",
          },
        ],
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: "You can keep a markdown fallback config in `.config/research-config.md` or configure this workspace inside Slack.",
          },
        ],
      },
    ],
  };
}

export function formatSlackConfigSummary(config: SlackConfig, destinationLabel?: string) {
  const destination =
    config.deliveryType === "channel"
      ? `Channel: ${destinationLabel ?? config.channelId ?? "#general"}`
      : "Direct message";

  return `*Delivery*: ${destination}\n*Query*: ${config.query}\n*Category*: ${config.category ?? "(none)"}\n*Search type*: ${config.searchType}\n*Schedule*: ${config.reportTime} ${config.timezone}`;
}

function formatSlackActivity(config: SlackConfig) {
  const activity: string[] = [];

  if (config.lastReportAt) {
    activity.push(`*Last report*: ${new Date(config.lastReportAt).toLocaleString()}`);
  }
  if (config.lastPreviewAt) {
    activity.push(`*Last preview*: ${new Date(config.lastPreviewAt).toLocaleString()}`);
  }

  return activity.join(" | ");
}

export async function getSlackClient(teamId?: string) {
  if (teamId) {
    await ensureBotReady();
    const installation = await slackAdapter.getInstallation(teamId);
    if (installation?.botToken) {
      return new WebClient(installation.botToken);
    }
  }

  if (defaultClient) {
    return defaultClient;
  }

  throw new Error("Slack bot token not configured. Set SLACK_BOT_TOKEN or install the app via OAuth.");
}

export async function openHomeTab(userId: string, teamId?: string) {
  const client = await getSlackClient(teamId);
  const config = teamId ? await loadSlackConfig(teamId) : null;
  const destinationLabel =
    config?.deliveryType === "channel"
      ? await formatChannelReference(client, config.channelId)
      : undefined;

  try {
    await client.views.publish({
      user_id: userId,
      view: buildHomeView(config, destinationLabel),
    });
  } catch (error) {
    const slackError = error as { data?: { error?: string } };
    if (slackError.data?.error === "not_enabled") {
      throw new Error(
        "App Home is not enabled for this Slack app. In api.slack.com → your app → Features → App Home, turn on “Home Tab”, then reinstall the app.",
      );
    }
    throw error;
  }
}

export function buildConfigModal(config: SlackConfig | null): any {
  const defaultConfig = config ?? {
    deliveryType: "channel",
    channelId: undefined,
    query: "",
    category: "",
    searchType: "all",
    maxNumResults: 8,
    reportTime: "09:00",
    timezone: "UTC",
    outputFormat: "markdown",
    model: "heavy",
    source: "slack",
  };

  const searchTypeLabels: Record<string, string> = {
    all: "All",
    web: "Web",
    proprietary: "Proprietary",
  };

  return {
    type: "modal",
    callback_id: "valyu_config",
    title: { type: "plain_text", text: "Report settings" },
    submit: { type: "plain_text", text: "Save" },
    close: { type: "plain_text", text: "Cancel" },
    blocks: [
      {
        type: "input",
        block_id: "delivery_type",
        label: { type: "plain_text", text: "Report destination" },
        element: {
          type: "static_select",
          action_id: "delivery",
          options: [
            { text: { type: "plain_text", text: "Channel" }, value: "channel" },
            { text: { type: "plain_text", text: "DM" }, value: "dm" },
          ],
          initial_option: {
            text: { type: "plain_text", text: defaultConfig.deliveryType === "channel" ? "Channel" : "DM" },
            value: defaultConfig.deliveryType,
          },
        },
      },
      {
        type: "input",
        block_id: "channel_id",
        optional: true,
        label: { type: "plain_text", text: "Channel" },
        element: {
          type: "conversations_select",
          action_id: "channel",
          default_to_current_conversation: false,
          response_url_enabled: false,
          ...(defaultConfig.channelId ? { initial_conversation: defaultConfig.channelId } : {}),
        },
      },
      {
        type: "input",
        block_id: "query_block",
        label: { type: "plain_text", text: "Valyu research prompt" },
        element: {
          type: "plain_text_input",
          action_id: "query",
          initial_value: defaultConfig.query,
          multiline: true,
          placeholder: {
            type: "plain_text",
            text: "Topic, scope, and questions for Valyu research.",
          },
        },
      },
      {
        type: "input",
        block_id: "category_block",
        optional: true,
        label: { type: "plain_text", text: "Category (optional)" },
        element: {
          type: "plain_text_input",
          action_id: "category",
          initial_value: defaultConfig.category ?? "",
        },
      },
      {
        type: "input",
        block_id: "search_type",
        label: { type: "plain_text", text: "Search type" },
        element: {
          type: "static_select",
          action_id: "search_type",
          options: [
            { text: { type: "plain_text", text: "All" }, value: "all" },
            { text: { type: "plain_text", text: "Web" }, value: "web" },
            { text: { type: "plain_text", text: "Proprietary" }, value: "proprietary" },
          ],
          initial_option: {
            text: {
              type: "plain_text",
              text: searchTypeLabels[defaultConfig.searchType] ?? "All",
            },
            value: defaultConfig.searchType,
          },
        },
      },
      {
        type: "input",
        block_id: "max_results",
        label: { type: "plain_text", text: "Max source results" },
        element: {
          type: "plain_text_input",
          action_id: "max_results",
          initial_value: String(defaultConfig.maxNumResults),
        },
      },
      {
        type: "input",
        block_id: "report_time",
        label: { type: "plain_text", text: "Daily report time" },
        element: {
          type: "plain_text_input",
          action_id: "report_time",
          initial_value: defaultConfig.reportTime,
        },
      },
      {
        type: "input",
        block_id: "timezone",
        label: { type: "plain_text", text: "Timezone" },
        element: {
          type: "plain_text_input",
          action_id: "timezone",
          initial_value: defaultConfig.timezone,
        },
      },
    ],
  };
}

export async function postReportToSlack(config: SlackConfig, reportMarkdown: string, teamId?: string) {
  const client = await getSlackClient(teamId);
  let channel = config.channelId;

  if (channel && config.deliveryType === "channel") {
    channel = await resolveChannelId(client, channel);
  }

  if (!channel && config.deliveryType === "channel") {
    throw new Error("Missing channelId for channel delivery.");
  }

  if (config.deliveryType === "dm") {
    const userId = config.channelId || config.userId || process.env.REPORT_USER_ID;
    if (!userId) {
      throw new Error("Missing user ID for DM delivery.");
    }
    const open = await client.conversations.open({ users: userId });
    channel = open.channel?.id;
  }

  if (!channel) {
    throw new Error("Could not resolve Slack destination channel.");
  }

  await client.chat.postMessage({
    channel,
    text: `Your Valyu DeepResearch report is ready: ${config.query}`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Your Valyu DeepResearch report is ready.*\n*Topic:* ${config.query}`,
        },
      },
    ],
  });

  await client.files.upload({
    channels: channel,
    content: reportMarkdown,
    filename: `valyu-deepresearch-report-${Date.now()}.md`,
    title: `Valyu DeepResearch Report`,
    filetype: "markdown",
  });
}

export async function postPreviewToSlack(config: SlackConfig, previewText: string, userId: string, teamId?: string) {
  const client = await getSlackClient(teamId);
  const open = await client.conversations.open({ users: userId });
  const channel = open.channel?.id;

  if (!channel) {
    throw new Error("Unable to open a DM with the requesting user.");
  }

  const deliveryNote =
    config.deliveryType === "channel"
      ? `The full report will be delivered to ${await formatChannelReference(client, config.channelId)} when it completes. Invite the bot to that channel if it is not already a member.`
      : "The full report will be delivered here as a DM when it completes.";

  await client.chat.postMessage({
    channel,
    text: `Here is a preview of your Valyu DeepResearch output for: ${config.query}`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Preview summary:*\n${previewText}`,
        },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: deliveryNote,
          },
        ],
      },
    ],
  });
}
