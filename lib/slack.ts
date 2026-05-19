import { WebClient } from "@slack/web-api";
import { ensureBotReady } from "@/lib/chatInit";
import { slackAdapter } from "@/lib/slackAdapter";
import { ReportConfig, loadSlackConfig, listAllReports } from "@/lib/storage";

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

export function buildHomeView(reports: ReportConfig[], destinationLabels: Record<string, string>, hasValyuKey: boolean): any {
  const blocks: any[] = [];

  if (!hasValyuKey) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: ":warning: *Valyu API key not configured*\nThis app requires a Valyu API key to run research and generate reports. Click the button below to set yours up.",
      },
    });
    blocks.push({
      type: "actions",
      elements: [
        {
          type: "button",
          text: { type: "plain_text", text: "Configure Valyu API Key" },
          action_id: "configure_valyu_key",
          style: "primary",
        },
      ],
    });
    blocks.push({
      type: "divider",
    });
  }

  blocks.push({
    type: "section",
    text: {
      type: "mrkdwn",
      text: "*Daily Reports & Research Agent Where You Work*\nDaily reports, deep research, and Slack assistant configuration.",
    },
  });

  if (reports.length === 0) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: "No reports configured yet. Use the button below to create your first report.",
      },
    });
  } else {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: `*${reports.length} report${reports.length === 1 ? "" : "s"} configured*`,
      },
    });

    for (const report of reports) {
      const label = destinationLabels[report.id] ?? "Unknown";
      const statusEmoji = report.paused ? ":pause_button: " : ":white_check_mark: ";
      const statusText = report.paused ? "Paused" : "Active";
      const titleDisplay = (report.title && report.title.trim()) || "Untitled Report";
      const queryPreview = report.query.length > 80 ? report.query.substring(0, 80) + "..." : report.query;

      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `${statusEmoji}*${titleDisplay}*\n• Query: ${queryPreview}\n• Destination: ${label}\n• Schedule: ${report.reportTime} ${report.timezone}\n• Mode: ${report.mode ?? "standard"}`,
        },
        accessory: {
          type: "overflow",
          action_id: `report_actions_${report.id}`,
          options: [
            {
              text: { type: "plain_text", text: "Edit" },
              value: "edit",
            },
            {
              text: { type: "plain_text", text: report.paused ? "Resume" : "Pause" },
              value: report.paused ? "resume" : "pause",
            },
            {
              text: { type: "plain_text", text: "Delete" },
              value: "delete",
            },
          ],
        },
      });

      blocks.push({
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Status: ${statusText} | Last run: ${report.lastReportAt ? new Date(report.lastReportAt).toLocaleString() : "Never"}`,
          },
        ],
      });

      blocks.push({
        type: "divider",
      });
    }
  }

  blocks.push({
    type: "actions",
    elements: [
      {
        type: "button",
        text: { type: "plain_text", text: "+ Add Report" },
        action_id: "add_report",
        style: "primary",
      },
      {
        type: "button",
        text: { type: "plain_text", text: "Preview now" },
        action_id: "preview_report",
      },
    ],
  });

  blocks.push({
    type: "context",
    elements: [
      {
        type: "mrkdwn",
        text: "You can keep a markdown fallback config in `.config/research-config.md` or configure reports inside Slack.",
      },
    ],
  });

  return {
    type: "home",
    blocks,
  };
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
  const reports = teamId ? await listAllReports(teamId) : [];

  const destinationLabels: Record<string, string> = {};
  for (const report of reports) {
    if (report.deliveryType === "channel" && report.channelId) {
      destinationLabels[report.id] = await formatChannelReference(client, report.channelId);
    } else {
      destinationLabels[report.id] = "Direct message";
    }
  }

  const hasValyuKey = teamId
    ? !!(await import("@/lib/storage").then((m) => m.getValyuApiKey(teamId)))
    : !!process.env.VALYU_API_KEY;

  try {
    await client.views.publish({
      user_id: userId,
      view: buildHomeView(reports, destinationLabels, hasValyuKey),
    });
  } catch (error) {
    const slackError = error as { data?: { error?: string } };
    if (slackError.data?.error === "not_enabled") {
      throw new Error(
        "App Home is not enabled for this Slack app. In api.slack.com -> your app -> Features -> App Home, turn on Home Tab, then reinstall the app.",
      );
    }
    throw error;
  }
}

export function buildConfigModal(report: ReportConfig | null, reportId?: string): any {
  const defaultConfig = report ?? {
    deliveryType: "channel",
    channelId: undefined,
    query: "",
    mode: "standard",
    useSlackTimezone: false,
    reportTime: "09:00",
    timezone: "UTC",
    outputFormat: "markdown",
    model: "heavy",
    source: "slack",
    title: "",
  };

  const isEditing = !!reportId;

  return {
    type: "modal",
    callback_id: "valyu_config",
    private_metadata: reportId ? JSON.stringify({ reportId }) : "",
    title: { type: "plain_text", text: isEditing ? "Edit Report" : "Add Report" },
    submit: { type: "plain_text", text: isEditing ? "Update" : "Create" },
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
        label: { type: "plain_text", text: "Research prompt (Ask anything)" },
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
        block_id: "title_block",
        optional: true,
        label: { type: "plain_text", text: "Report title (for Slack notifications)" },
        element: {
          type: "plain_text_input",
          action_id: "title",
          initial_value: defaultConfig.title || "",
          placeholder: {
            type: "plain_text",
            text: "e.g., Competitor Analysis, Market Research",
          },
        },
      },
      {
        type: "input",
        block_id: "mode_block",
        label: { type: "plain_text", text: "Mode type" },
        element: {
          type: "static_select",
          action_id: "mode",
          options: [
            { text: { type: "plain_text", text: "Standard" }, value: "standard" },
            { text: { type: "plain_text", text: "Fast" }, value: "fast" },
            { text: { type: "plain_text", text: "Lite" }, value: "lite" },
            { text: { type: "plain_text", text: "Heavy" }, value: "heavy" },
            { text: { type: "plain_text", text: "Max" }, value: "max" },
          ],
          initial_option: {
            text: {
              type: "plain_text",
              text: defaultConfig.mode ? `${defaultConfig.mode[0].toUpperCase()}${defaultConfig.mode.slice(1)}` : "Standard",
            },
            value: defaultConfig.mode ?? "standard",
          },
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
        block_id: "use_slack_tz_block",
        optional: true,
        label: { type: "plain_text", text: "Timezone preference" },
        element: {
          type: "checkboxes",
          action_id: "use_slack_tz",
          options: [
            { text: { type: "plain_text", text: "Use my Slack account timezone (recommended)" }, value: "use_slack_tz" },
          ],
          ...(defaultConfig.useSlackTimezone ? { initial_options: [ { text: { type: "plain_text", text: "Use my Slack account timezone (recommended)" }, value: "use_slack_tz" } ] } : {}),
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

export function buildDeleteConfirmationModal(reportId: string, reportTitle: string): any {
  return {
    type: "modal",
    callback_id: "delete_report_confirm",
    private_metadata: JSON.stringify({ reportId }),
    title: { type: "plain_text", text: "Delete Report" },
    submit: { type: "plain_text", text: "Delete", emoji: true },
    close: { type: "plain_text", text: "Cancel" },
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `Are you sure you want to delete the report "*${reportTitle || "Untitled Report"}*"? This action cannot be undone.`,
        },
      },
    ],
  };
}

export function buildValyuKeyModal(hasExistingKey: boolean): any {
  return {
    type: "modal",
    callback_id: "valyu_api_key_config",
    title: { type: "plain_text", text: hasExistingKey ? "Update Valyu API Key" : "Configure Valyu API Key" },
    submit: { type: "plain_text", text: "Save" },
    close: { type: "plain_text", text: "Cancel" },
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: hasExistingKey
            ? "Enter your new Valyu API key. This will replace the current key for this workspace."
            : "Enter your Valyu API key to enable deep research and report generation.\n\nGet a key at [valyu.ai](https://valyu.ai)",
        },
      },
      {
        type: "input",
        block_id: "valyu_key_block",
        label: { type: "plain_text", text: "Valyu API Key" },
        element: {
          type: "plain_text_input",
          action_id: "valyu_api_key",
          placeholder: {
            type: "plain_text",
            text: "Enter your Valyu API key",
          },
        },
      },
    ],
  };
}

function stripLinksAndTables(text: string): string {
  let t = text;

  t = t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

  t = t.replace(/^\|.*\|$/gm, '');

  t = t.replace(/^[-]{3,}\s*$/gm, '');

  t = t.replace(/\n{3,}/g, '\n\n');

  return t.trim();
}

function markdownToSlackMrkdwn(md: string): string {
  let text = stripLinksAndTables(md);

  const boldPlaceholder = '\u0000BOLD\u0000';
  const italicPlaceholder = '\u0000ITALIC\u0000';

  text = text.replace(/\*\*(.+?)\*\*/g, `${boldPlaceholder}$1${boldPlaceholder}`);
  text = text.replace(/__(.+?)__/g, `${boldPlaceholder}$1${boldPlaceholder}`);
  text = text.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, `${italicPlaceholder}$1${italicPlaceholder}`);

  text = text.replace(new RegExp(boldPlaceholder, 'g'), '*');
  text = text.replace(new RegExp(italicPlaceholder, 'g'), '_');

  text = text.replace(/^#{1,6}\s+(.+)$/gm, '*$1*');

  text = text.replace(/^---+$/gm, '');
  text = text.replace(/^\*\*\*+$/gm, '');

  text = text.replace(/```[\s\S]*?```/g, '');

  text = text.replace(/`([^`]+)`/g, '`$1`');

  return text.trim();
}

function markdownToSlackSummary(md: string): string {
  let text = stripLinksAndTables(md);

  const boldPlaceholder = '\u0000BOLD\u0000';
  const italicPlaceholder = '\u0000ITALIC\u0000';

  text = text.replace(/\*\*(.+?)\*\*/g, `${boldPlaceholder}$1${boldPlaceholder}`);
  text = text.replace(/__(.+?)__/g, `${boldPlaceholder}$1${boldPlaceholder}`);
  text = text.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, `${italicPlaceholder}$1${italicPlaceholder}`);

  text = text.replace(new RegExp(boldPlaceholder, 'g'), '*');
  text = text.replace(new RegExp(italicPlaceholder, 'g'), '_');

  text = text.replace(/^#{1,6}\s+(.+)$/gm, '*$1*');

  text = text.replace(/```[\s\S]*?```/g, '');

  const lines = text.split('\n').filter(line => line.trim().length > 0);
  return lines.join('\n');
}

interface KeyFinding {
  title: string;
  summary: string;
}

function extractKeyFindings(markdown: string): KeyFinding[] {
  const findings: KeyFinding[] = [];
  const skipKeywords = ['references', 'sources', 'source', 'methodology', 'introduction', 'conclusion', 'about this report', 'executive summary'];

  const lines = markdown.split('\n');
  let currentHeader = '';
  let currentContentLines: string[] = [];

  function flushSection() {
    if (!currentHeader || currentContentLines.length === 0) return;

    const lowerHeader = currentHeader.toLowerCase();
    for (const keyword of skipKeywords) {
      if (lowerHeader.includes(keyword)) return;
    }

    const paragraphs = currentContentLines.join('\n').split('\n\n').filter(p => p.trim().length > 0 && !p.trim().startsWith('---'));
    if (paragraphs.length === 0) return;

    let summary = paragraphs[0].trim();
    summary = stripLinksAndTables(summary);
    summary = summary.replace(/^[-*+]\s+/, '').replace(/^\d+\.\s+/, '');
    if (summary.length > 280) {
      summary = summary.substring(0, 280).trimEnd();
      const lastSpace = summary.lastIndexOf(' ');
      if (lastSpace > 200) {
        summary = summary.substring(0, lastSpace) + '...';
      } else {
        summary += '...';
      }
    }

    findings.push({ title: currentHeader, summary });
  }

  for (const line of lines) {
    const headerMatch = line.match(/^(#{2,4})\s+(.+)$/);
    if (headerMatch) {
      flushSection();
      currentHeader = headerMatch[2].trim();
      currentContentLines = [];
    } else if (line.trim().length > 0) {
      currentContentLines.push(line);
    }
  }

  flushSection();

  if (findings.length === 0) {
    const bulletPattern = /^[\s]*[-*+]\s+\*\*(.+?)\*\*[:\s—–-]+(.+)$/gm;
    let match;
    while ((match = bulletPattern.exec(markdown)) !== null) {
      findings.push({
        title: match[1].trim(),
        summary: stripLinksAndTables(match[2].trim().substring(0, 280)),
      });
      if (findings.length >= 4) break;
    }
  }

  if (findings.length === 0) {
    const bulletPattern = /^[\s]*[-*+]\s+(.+)$/gm;
    const bullets: string[] = [];
    let match;
    while ((match = bulletPattern.exec(markdown)) !== null) {
      bullets.push(match[1].trim());
    }

    const numberedPattern = /^\d+\.\s+(.+)$/gm;
    while ((match = numberedPattern.exec(markdown)) !== null) {
      bullets.push(match[1].trim());
    }

    const uniqueBullets = [...new Set(bullets)].slice(0, 4);
    for (const bullet of uniqueBullets) {
      const colonIndex = bullet.indexOf(':');
      const dashIndex = bullet.indexOf(' —');
      const splitIndex = colonIndex > 0 && colonIndex < 80 ? colonIndex : dashIndex > 0 && dashIndex < 80 ? dashIndex : -1;

      if (splitIndex > 0) {
        findings.push({
          title: bullet.substring(0, splitIndex).trim().replace(/\*\*/g, ''),
          summary: stripLinksAndTables(bullet.substring(splitIndex + 1).trim().substring(0, 280)),
        });
      } else {
        findings.push({
          title: bullet.substring(0, 80).replace(/\*\*/g, ''),
          summary: stripLinksAndTables(bullet.length > 80 ? bullet.substring(80, 280) : ''),
        });
      }
    }
  }

  return findings.slice(0, 4);
}

export async function postReportToSlack(
  config: ReportConfig,
  reportResult: { markdown: string; pdfUrl?: string; pdfBuffer?: Buffer },
  teamId?: string,
) {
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

  const findings = extractKeyFindings(reportResult.markdown);
  const titleDisplay = (config.title && config.title.trim()) || "Valyu DeepResearch Report";

  const initialMsg = await client.chat.postMessage({
    channel,
    text: `Your ${titleDisplay} report is ready`,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Your ${titleDisplay} report is ready.*`,
        },
      },
    ],
  });

  const threadTs = initialMsg.ts;

  let threadText = `*Key Findings:*`;
  const blocks: any[] = [];

  if (findings.length > 0) {
    for (let i = 0; i < findings.length; i++) {
      const finding = findings[i];
      const mrkdwnTitle = markdownToSlackMrkdwn(finding.title);
      const mrkdwnSummary = markdownToSlackSummary(finding.summary);

      threadText += `\n\n*${i + 1}. ${mrkdwnTitle}*\n${mrkdwnSummary}`;

      blocks.push({
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*${i + 1}. ${mrkdwnTitle}*\n${mrkdwnSummary}`,
        },
      });
    }
  } else {
    const mrkdwnSummary = markdownToSlackSummary(reportResult.markdown.substring(0, 500));
    threadText += `\n\n${mrkdwnSummary}`;
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: mrkdwnSummary,
      },
    });
  }

  await client.chat.postMessage({
    channel,
    thread_ts: threadTs,
    text: threadText,
    blocks,
  });

  // Upload PDF file to thread
  if (reportResult.pdfBuffer) {
    await client.files.uploadV2({
      channel_id: channel,
      thread_ts: threadTs,
      file_uploads: [
        {
          file: reportResult.pdfBuffer,
          filename: `${titleDisplay.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.pdf`,
          title: `${titleDisplay} - PDF`,
        },
      ],
    });
  } else if (reportResult.pdfUrl) {
    await client.chat.postMessage({
      channel,
      thread_ts: threadTs,
      text: `PDF report is available here: ${reportResult.pdfUrl}`,
    });
  }
}

export async function postPreviewToSlack(config: ReportConfig, previewText: string, userId: string, teamId?: string) {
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
    text: `Here is a preview of your deepResearch output for: ${config.query}`,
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
