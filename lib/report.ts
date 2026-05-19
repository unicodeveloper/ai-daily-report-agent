import { ReportConfig, updateReport, listSlackConfigTeamIds, listActiveReports } from "@/lib/storage";
import { loadMarkdownConfig } from "@/lib/config";
import { runDeepResearch, runPreview } from "@/lib/valyu";
import { postReportToSlack, postPreviewToSlack, getSlackClient } from "@/lib/slack";

const REPORT_RUN_WINDOW_MINUTES = 15;

function parseTimeToMinutes(time: string) {
  const match = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(time);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}

function getLocalTimeInMinutes(date: Date, timezone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(date);
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
    const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
    return hour * 60 + minute;
  } catch {
    return getLocalTimeInMinutes(date, "UTC");
  }
}

function normalizeMinutes(value: number) {
  const wrapped = value % (24 * 60);
  return wrapped < 0 ? wrapped + 24 * 60 : wrapped;
}

function getReportLeadMinutes(config: ReportConfig) {
  return config.mode === "standard" ? 30 : 10;
}

export function shouldRunScheduledReport(config: ReportConfig, now = new Date()) {
  const reportMinutes = parseTimeToMinutes(config.reportTime);
  if (reportMinutes === null) {
    return false;
  }

  const kickoffMinutes = normalizeMinutes(reportMinutes - getReportLeadMinutes(config));
  const currentLocalMinutes = getLocalTimeInMinutes(now, config.timezone || "UTC");
  const delta = normalizeMinutes(currentLocalMinutes - kickoffMinutes);
  return delta < REPORT_RUN_WINDOW_MINUTES;
}

export async function getEffectiveConfig(teamId?: string): Promise<ReportConfig[]> {
  if (teamId) {
    const reports = await listActiveReports(teamId);
    if (reports.length > 0) {
      return reports;
    }
  }

  const markdownConfig = await loadMarkdownConfig();
  return [markdownConfig];
}

export async function generateReport(config: ReportConfig, teamId?: string) {
  const reportResult = await runDeepResearch(config, teamId);
  await postReportToSlack(config, reportResult, teamId);

  if (teamId && config.source === "slack") {
    await updateReport(teamId, config.id, { lastReportAt: new Date().toISOString() });
  }

  return reportResult.markdown;
}

async function resolveTimezoneForReport(report: ReportConfig, teamId: string): Promise<ReportConfig> {
  if (!report.useSlackTimezone || !report.userId) {
    return report;
  }
  try {
    const client = await getSlackClient(teamId);
    const info = await client.users.info({ user: report.userId });
    if (info.user?.tz) {
      return { ...report, timezone: info.user.tz };
    }
  } catch (e) {
    // fallback to configured timezone
  }
  return report;
}

export async function runScheduledReports() {
  const forceRun = process.env.FORCE_REPORT_RUN === "true";
  const explicitTeamId = process.env.SLACK_TEAM_ID?.trim();

  if (explicitTeamId) {
    const reports = await getEffectiveConfig(explicitTeamId);
    const dueReports = await Promise.all(
      reports.map(async (report) => {
        const resolvedReport = await resolveTimezoneForReport(report, explicitTeamId);
        if (forceRun || shouldRunScheduledReport(resolvedReport)) {
          return resolvedReport;
        }
        return null;
      }),
    );

    const validReports = dueReports.filter((r): r is ReportConfig => r !== null);
    await Promise.allSettled(
      validReports.map((report) => generateReport(report, explicitTeamId)),
    );

    return { teamIds: validReports.length > 0 ? [explicitTeamId] : [] };
  }

  const teamIds = await listSlackConfigTeamIds();
  if (teamIds.length > 0) {
    const dueTeamIds: string[] = [];

    const allTeamWork = teamIds.map(async (teamId) => {
      const reports = await listActiveReports(teamId);
      const dueReports = await Promise.all(
        reports.map(async (report) => {
          const resolvedReport = await resolveTimezoneForReport(report, teamId);
          if (forceRun || shouldRunScheduledReport(resolvedReport)) {
            return resolvedReport;
          }
          return null;
        }),
      );

      const validReports = dueReports.filter((r): r is ReportConfig => r !== null);
      if (validReports.length > 0) {
        dueTeamIds.push(teamId);
      }

      return Promise.allSettled(
        validReports.map((report) => generateReport(report, teamId)),
      );
    });

    await Promise.allSettled(allTeamWork);
    return { teamIds: dueTeamIds };
  }

  const config = await loadMarkdownConfig();
  if (forceRun || shouldRunScheduledReport(config)) {
    await generateReport(config);
  }
  return { teamIds: [] as string[] };
}

export async function triggerReportPreview(teamId: string, userId: string) {
  const reports = await listActiveReports(teamId);
  if (reports.length === 0) {
    throw new Error("No reports configured. Set up at least one report before requesting a preview.");
  }

  const report = reports[0];
  const previewText = await runPreview(report, teamId);
  await postPreviewToSlack(report, previewText, userId, teamId);

  if (report.source === "slack") {
    await updateReport(teamId, report.id, { lastPreviewAt: new Date().toISOString() });
  }
}
