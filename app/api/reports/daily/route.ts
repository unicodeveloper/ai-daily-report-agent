import { runScheduledReports } from "@/lib/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const { teamIds } = await runScheduledReports();
  return new Response(
    teamIds.length
      ? `Daily report triggered for team(s): ${teamIds.join(", ")}`
      : "Daily report triggered using markdown/env fallback config",
    { status: 200 },
  );
}

export async function POST() {
  const { teamIds } = await runScheduledReports();
  return new Response(
    teamIds.length
      ? `Daily report triggered for team(s): ${teamIds.join(", ")}`
      : "Daily report triggered using markdown/env fallback config",
    { status: 200 },
  );
}
