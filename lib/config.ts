import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { ReportConfig } from "@/lib/storage";

const DEFAULT_CONFIG: ReportConfig = {
  id: "markdown-fallback",
  deliveryType: "channel",
  channelId: process.env.REPORT_CHANNEL || "#general",
  query: process.env.REPORT_QUERY || "Daily Valyu deep research on enterprise AI agents and market shifts",
  category: "enterprise software",
  searchType: "all",
  maxNumResults: 8,
  reportTime: "09:00",
  timezone: "UTC",
  mode: "standard",
  useSlackTimezone: false,
  model: "heavy",
  source: "file",
  paused: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

export async function loadMarkdownConfig(): Promise<ReportConfig> {
  try {
    const configPath = path.join(process.cwd(), ".config", "research-config.md");
    const raw = await fs.readFile(configPath, "utf8");
    const parsed = matter(raw);
    const data = parsed.data as Partial<ReportConfig>;
    const bodyQuery = parsed.content.trim();
    const query = data.query?.toString().trim() || bodyQuery || DEFAULT_CONFIG.query;

    return {
      ...DEFAULT_CONFIG,
      ...(data.deliveryType ? { deliveryType: data.deliveryType } : {}),
      ...(data.channelId ? { channelId: data.channelId } : {}),
      query,
      ...(data.category ? { category: data.category } : {}),
      ...(data.searchType ? { searchType: data.searchType } : {}),
      ...(typeof data.maxNumResults === "number" ? { maxNumResults: data.maxNumResults } : {}),
      ...(data.reportTime ? { reportTime: data.reportTime } : {}),
      ...(data.timezone ? { timezone: data.timezone } : {}),
      ...(data.mode ? { mode: data.mode } : {}),
      ...(typeof data.useSlackTimezone === "boolean" ? { useSlackTimezone: data.useSlackTimezone } : {}),
      ...(data.model ? { model: data.model } : {}),
      ...(data.userId ? { userId: data.userId } : {}),
      source: "file",
    };
  } catch (error) {
    return DEFAULT_CONFIG;
  }
}

export function formatConfigSummary(config: ReportConfig) {
  const destination = config.deliveryType === "channel"
    ? `Channel: ${config.channelId ?? "#general"}`
    : "Direct message to the install user";

  const tzNote = config.useSlackTimezone ? " (using Slack timezone)" : "";

  return `*Delivery*: ${destination}\n*Query*: ${config.query}\n*Mode*: ${config.mode ?? config.model ?? "standard"}\n*Output*: Markdown + PDF\n*Schedule*: ${config.reportTime} ${config.timezone}${tzNote}`;
}
