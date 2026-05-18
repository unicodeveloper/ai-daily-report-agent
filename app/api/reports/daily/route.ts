import { generateReport, getEffectiveConfig } from "@/lib/report";

export const runtime = "nodejs";

export async function GET() {
  const config = await getEffectiveConfig(process.env.SLACK_TEAM_ID ?? "default");
  await generateReport(config);
  return new Response("Daily report triggered", { status: 200 });
}

export async function POST() {
  const config = await getEffectiveConfig(process.env.SLACK_TEAM_ID ?? "default");
  await generateReport(config);
  return new Response("Daily report triggered", { status: 200 });
}
