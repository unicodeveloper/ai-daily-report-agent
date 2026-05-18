import Redis from "ioredis";

const redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379");

export type SlackConfig = {
  deliveryType: "channel" | "dm";
  channelId?: string;
  query: string;
  category?: string;
  searchType: "all" | "web" | "proprietary";
  maxNumResults: number;
  reportTime: string;
  timezone: string;
  outputFormat?: "markdown" | "pdf";
  model?: string;
  userId?: string;
  source: "slack" | "file";
  lastReportAt?: string;
  lastPreviewAt?: string;
};

const ROOT_KEY = "slack-deep-research:config";

export async function loadSlackConfig(teamId: string): Promise<SlackConfig | null> {
  const raw = await redis.get(`${ROOT_KEY}:${teamId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SlackConfig;
  } catch {
    return null;
  }
}

export async function saveSlackConfig(teamId: string, config: SlackConfig) {
  await redis.set(`${ROOT_KEY}:${teamId}`, JSON.stringify(config));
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
