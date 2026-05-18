import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { SlackConfig } from "@/lib/storage";

const DEFAULT_CONFIG: SlackConfig = {
  deliveryType: "channel",
  channelId: process.env.REPORT_CHANNEL || "#general",
  query: process.env.REPORT_QUERY || "Daily Valyu deep research on enterprise AI agents and market shifts",
  category: "enterprise software",
  searchType: "all",
  maxNumResults: 8,
  reportTime: "09:00",
  timezone: "UTC",
  outputFormat: "markdown",
  model: "heavy",
  source: "file",
};

export async function loadMarkdownConfig(): Promise<SlackConfig> {
  try {
    const configPath = path.join(process.cwd(), ".config", "research-config.md");
    const raw = await fs.readFile(configPath, "utf8");
    const parsed = matter(raw);
    const data = parsed.data as Partial<SlackConfig>;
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
      ...(data.outputFormat ? { outputFormat: data.outputFormat } : {}),
      ...(data.model ? { model: data.model } : {}),
      ...(data.userId ? { userId: data.userId } : {}),
      source: "file",
    };
  } catch (error) {
    return DEFAULT_CONFIG;
  }
}

export function formatConfigSummary(config: SlackConfig) {
  const destination = config.deliveryType === "channel"
    ? `Channel: ${config.channelId ?? "#general"}`
    : "Direct message to the install user";

  return `*Delivery*: ${destination}\n*Query*: ${config.query}\n*Category*: ${config.category ?? "(none)"}\n*Search type*: ${config.searchType}\n*Schedule*: ${config.reportTime} ${config.timezone}`;
}
