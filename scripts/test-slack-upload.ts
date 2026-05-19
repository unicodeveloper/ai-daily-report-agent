#!/usr/bin/env ts-node
import { config as loadDotenv } from 'dotenv';
import type { ReportConfig } from '../lib/storage.js';

loadDotenv({ path: '.env.local' });

async function main() {
  const { listActiveReports } = await import('../lib/storage.js');
  const { postReportToSlack } = await import('../lib/slack.js');

  const teamId = process.env.REPORT_TEAM_ID || 'T0AFJJW90SG';
  const reports = await listActiveReports(teamId);
  
  if (!reports.length) {
    throw new Error(`No active reports found for team ${teamId}`);
  }

  const config = reports[0];

  console.log('Testing Slack formatting to channel:', config.channelId);

  // Mock report data with realistic markdown content
  const mockMarkdown = `# Competitor Analysis Report

## Executive Summary
This report analyzes key developments in the search provider space, including major product launches and competitive positioning.

## Key Findings

- Google I/O keynote announcement live - new search and data API features
- Tavily releases Peerbound case study claiming 5x accuracy over Exa and Perplexity  
- Claude Code v2.1.144 released with enhanced capabilities
- Nebius acquiring AI companies (Clarifai + Eigen AI) for software layer consolidation
- Market consolidation trend accelerating among enterprise AI vendors

## Market Trends

The AI search and research tools market is consolidating rapidly. Enterprise customers are increasingly looking for integrated solutions rather than point products. Google's strong distribution advantage through Search and recent API announcements position them competitively.

## Recommendations

1. Monitor Google's Search API adoption rates among enterprise customers
2. Track Tavily positioning against other research tools
3. Evaluate Nebius acquisition strategy impact on market dynamics

## Conclusion

The competitive landscape continues to evolve with major announcements this quarter. Consolidation and integration capabilities are becoming key differentiators.`;

  // Create a simple mock PDF buffer (minimal valid PDF)
  const mockPdfBuffer = Buffer.from(
    '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj xref 0 4 0000000000 65535 f 0000000009 00000 n 0000000058 00000 n 0000000115 00000 n trailer<</Size 4/Root 1 0 R>>startxref 196 %%EOF'
  );

  const mockReportResult = {
    markdown: mockMarkdown,
    pdfBuffer: mockPdfBuffer,
  };

  // Test with title configured
  console.log('Posting formatted report with title to Slack...');
  const testConfig: ReportConfig = {
    ...config,
    title: 'Daily Competitor Analysis',
  };
  
  await postReportToSlack(testConfig, mockReportResult, teamId);
  console.log('✓ Slack formatting test completed successfully!');
}

main().catch((error) => {
  console.error('Slack formatting test failed:', error);
  process.exit(1);
});
