#!/usr/bin/env ts-node
import { config as loadDotenv } from 'dotenv';
loadDotenv({ path: '.env.local' });

process.env.FORCE_REPORT_RUN = 'true';

import { runScheduledReports } from '../lib/report';

(async () => {
  try {
    console.log('Running runScheduledReports() with FORCE_REPORT_RUN=true');
    const res = await runScheduledReports();
    console.log('Result:', JSON.stringify(res, null, 2));
  } catch (err) {
    console.error('Error running scheduled reports:', err);
    process.exit(1);
  }
})();
