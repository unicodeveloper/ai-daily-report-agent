#!/usr/bin/env ts-node
import { config as loadDotenv } from 'dotenv';
import type { ReportConfig } from '../lib/storage.js';

// Ensure env vars are loaded before any other imports
loadDotenv({ path: '.env.local' });

async function main() {
  const { listSlackConfigTeamIds, listActiveReports } = await import('../lib/storage.js');
  const { generateReport } = await import('../lib/report.js');
  const teamIds = await listSlackConfigTeamIds();
  if (!teamIds.length) {
    throw new Error('No Slack team configs found in Redis.');
  }

  const teamId = process.env.REPORT_TEAM_ID || teamIds[0];
  const reports = await listActiveReports(teamId);
  if (!reports.length) {
    throw new Error(`No active reports found for team ${teamId}`);
  }

  const report = reports[0];

  const testConfig: ReportConfig = {
    ...report,
    mode: 'standard',
  };

  console.log('Running test report against team:', teamId);
  console.log('Report ID:', testConfig.id);
  console.log('Channel ID:', testConfig.channelId);
  console.log('Mode:', testConfig.mode);
  console.log('Report time:', testConfig.reportTime, 'Timezone:', testConfig.timezone);

  await generateReport(testConfig, teamId);
  console.log('Test report completed.');
}

main().catch((error) => {
  console.error('Test report failed:', error);
  process.exit(1);
});
