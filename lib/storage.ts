import Redis from "ioredis";
import { randomUUID } from "crypto";

const redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");

export type ReportConfig = {
  id: string;
  deliveryType: "channel" | "dm";
  channelId?: string;
  query: string;
  title?: string;
  category?: string;
  searchType: "all" | "web" | "proprietary";
  maxNumResults: number;
  reportTime: string;
  timezone: string;
  outputFormat?: "markdown" | "pdf";
  mode?: string;
  useSlackTimezone?: boolean;
  model?: string;
  userId?: string;
  source: "slack" | "file";
  paused: boolean;
  lastReportAt?: string;
  lastPreviewAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type SlackConfig = {
  reports: ReportConfig[];
};

const ROOT_KEY = "slack-deep-research:config";
const VALYU_KEY_PREFIX = "slack-deep-research:valyu-key";

export async function getValyuApiKey(teamId: string): Promise<string | null> {
  return await redis.get(`${VALYU_KEY_PREFIX}:${teamId}`);
}

export async function setValyuApiKey(teamId: string, apiKey: string): Promise<void> {
  await redis.set(`${VALYU_KEY_PREFIX}:${teamId}`, apiKey);
}

export async function deleteValyuApiKey(teamId: string): Promise<void> {
  await redis.del(`${VALYU_KEY_PREFIX}:${teamId}`);
}

function createReport(partial: Omit<ReportConfig, "id" | "createdAt" | "updatedAt">): ReportConfig {
  const now = new Date().toISOString();
  return {
    ...partial,
    id: randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
}

export async function loadSlackConfig(teamId: string): Promise<SlackConfig | null> {
  const raw = await redis.get(`${ROOT_KEY}:${teamId}`);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SlackConfig;
    if (parsed.reports) return parsed;

    const legacy = parsed as Record<string, unknown>;
    if (legacy.deliveryType && legacy.query) {
      const now = new Date().toISOString();
      const migratedReport: ReportConfig = {
        id: randomUUID(),
        deliveryType: legacy.deliveryType as "channel" | "dm",
        channelId: legacy.channelId as string | undefined,
        query: legacy.query as string,
        title: (legacy.title as string) || undefined,
        category: (legacy.category as string) || "",
        searchType: (legacy.searchType as "all" | "web" | "proprietary") || "all",
        maxNumResults: (legacy.maxNumResults as number) || 8,
        reportTime: (legacy.reportTime as string) || "09:00",
        timezone: (legacy.timezone as string) || "UTC",
        mode: (legacy.mode as string) || "standard",
        useSlackTimezone: (legacy.useSlackTimezone as boolean) || false,
        model: (legacy.model as string) || undefined,
        userId: (legacy.userId as string) || undefined,
        source: (legacy.source as "slack" | "file") || "slack",
        paused: false,
        lastReportAt: (legacy.lastReportAt as string) || undefined,
        lastPreviewAt: (legacy.lastPreviewAt as string) || undefined,
        createdAt: now,
        updatedAt: now,
      };
      const migrated: SlackConfig = { reports: [migratedReport] };
      await saveSlackConfig(teamId, migrated);
      return migrated;
    }

    return parsed;
  } catch {
    return null;
  }
}

export async function saveSlackConfig(teamId: string, config: SlackConfig) {
  await redis.set(`${ROOT_KEY}:${teamId}`, JSON.stringify(config));
}

export async function addReport(teamId: string, report: Omit<ReportConfig, "id" | "createdAt" | "updatedAt">): Promise<ReportConfig> {
  const config = await loadSlackConfig(teamId) ?? { reports: [] };
  if (!config.reports) {
    config.reports = [];
  }
  const newReport = createReport(report);
  config.reports.push(newReport);
  await saveSlackConfig(teamId, config);
  return newReport;
}

export async function getReport(teamId: string, reportId: string): Promise<ReportConfig | null> {
  const config = await loadSlackConfig(teamId);
  if (!config || !config.reports) return null;
  return config.reports.find((r) => r.id === reportId) ?? null;
}

export async function updateReport(teamId: string, reportId: string, patch: Partial<ReportConfig>): Promise<ReportConfig | null> {
  const config = await loadSlackConfig(teamId);
  if (!config || !config.reports) return null;
  const idx = config.reports.findIndex((r) => r.id === reportId);
  if (idx === -1) return null;
  config.reports[idx] = { ...config.reports[idx], ...patch, updatedAt: new Date().toISOString() };
  await saveSlackConfig(teamId, config);
  return config.reports[idx];
}

export async function deleteReport(teamId: string, reportId: string): Promise<boolean> {
  const config = await loadSlackConfig(teamId);
  if (!config || !config.reports) return false;
  const before = config.reports.length;
  config.reports = config.reports.filter((r) => r.id !== reportId);
  if (config.reports.length === before) return false;
  await saveSlackConfig(teamId, config);
  return true;
}

export async function listAllReports(teamId: string): Promise<ReportConfig[]> {
  const config = await loadSlackConfig(teamId);
  return config?.reports ?? [];
}

export async function listActiveReports(teamId: string): Promise<ReportConfig[]> {
  const config = await loadSlackConfig(teamId);
  return config?.reports?.filter((r) => !r.paused) ?? [];
}

export async function updateSlackConfig(teamId: string, patch: Partial<SlackConfig>) {
  const existing = await loadSlackConfig(teamId);
  if (!existing) {
    throw new Error(`No Slack configuration found for team ${teamId}`);
  }

  await saveSlackConfig(teamId, {
    ...existing,
    ...patch,
  });
}

export async function listSlackConfigTeamIds(): Promise<string[]> {
  const keys = await redis.keys(`${ROOT_KEY}:*`);
  return keys.map((key) => key.slice(`${ROOT_KEY}:`.length));
}

export async function closeStorage() {
  await redis.quit();
}
