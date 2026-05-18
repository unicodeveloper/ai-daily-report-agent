import { loadSlackConfig, SlackConfig, updateSlackConfig, listSlackConfigTeamIds } from "@/lib/storage";
import { loadMarkdownConfig } from "@/lib/config";
import { runDeepResearch, runPreview } from "@/lib/valyu";
import { postReportToSlack, postPreviewToSlack } from "@/lib/slack";

export async function getEffectiveConfig(teamId?: string): Promise<SlackConfig> {
  if (teamId) {
    const slackConfig = await loadSlackConfig(teamId);
    if (slackConfig) {
      return slackConfig;
    }
  }

  return await loadMarkdownConfig();
}

export async function generateReport(config: SlackConfig, teamId?: string) {
  const reportMarkdown = String(await runDeepResearch(config));
  await postReportToSlack(config, reportMarkdown, teamId);

  if (teamId) {
    const existingConfig = await loadSlackConfig(teamId);
    if (existingConfig) {
      await updateSlackConfig(teamId, { lastReportAt: new Date().toISOString() });
    }
  }

  return reportMarkdown;
}

export async function runScheduledReports() {
  const explicitTeamId = process.env.SLACK_TEAM_ID?.trim();
  if (explicitTeamId) {
    const config = await getEffectiveConfig(explicitTeamId);
    await generateReport(config, explicitTeamId);
    return { teamIds: [explicitTeamId] };
  }

  const teamIds = await listSlackConfigTeamIds();
  if (teamIds.length > 0) {
    for (const teamId of teamIds) {
      const config = await getEffectiveConfig(teamId);
      await generateReport(config, teamId);
    }
    return { teamIds };
  }

  const config = await getEffectiveConfig();
  await generateReport(config);
  return { teamIds: [] as string[] };
}

export async function triggerReportPreview(teamId: string, userId: string) {
  const config = await getEffectiveConfig(teamId);
  if (config.deliveryType === "dm") {
    config.channelId = userId;
  }

  const previewText = await runPreview(config);
  await postPreviewToSlack(config, previewText, userId, teamId);

  const existingConfig = await loadSlackConfig(teamId);
  if (existingConfig) {
    await updateSlackConfig(teamId, { lastPreviewAt: new Date().toISOString() });
  }
}
