import { saveSlackConfig, loadSlackConfig } from "@/lib/storage";
import { buildConfigModal, openHomeTab, getSlackClient } from "@/lib/slack";
import { triggerReportPreview } from "@/lib/report";

export const runtime = "nodejs";

function parsePayload(body: string) {
  const params = new URLSearchParams(body);
  const payload = params.get("payload");
  const command = params.get("command");
  return { payload: payload ? JSON.parse(payload) : undefined, command, params };
}

export async function POST(request: Request) {
  const body = await request.text();
  const { payload, command, params } = parsePayload(body);

  if (command === "/valyu-setup") {
    const triggerId = params.get("trigger_id");
    const teamId = params.get("team_id") ?? undefined;
    if (!triggerId) {
      return new Response("Missing trigger_id", { status: 400 });
    }

    const config = await loadSlackConfig(params.get("team_id") ?? "default");
    const view = buildConfigModal(config);
    const client = await getSlackClient(teamId);
    await client.views.open({ trigger_id: triggerId, view });
    return new Response("", { status: 200 });
  }

  if (!payload) {
    return new Response("Unsupported interaction", { status: 400 });
  }

  if (payload.type === "block_actions") {
    const action = payload.actions?.[0];
    if (!action) {
      return new Response("No action found", { status: 400 });
    }

    if (action.action_id === "open_setup_modal") {
      const teamId = payload.team?.id ?? undefined;
      const view = buildConfigModal(await loadSlackConfig(payload.team?.id ?? "default"));
      const client = await getSlackClient(teamId);
      await client.views.open({ trigger_id: payload.trigger_id, view });
      return new Response("", { status: 200 });
    }

    if (action.action_id === "preview_report") {
      await triggerReportPreview(payload.team?.id ?? "default", payload.user.id);
      return new Response("", { status: 200 });
    }
  }

  if (payload.type === "view_submission" && payload.view.callback_id === "valyu_config") {
    const values = payload.view.state.values;
    const deliveryType = values.delivery_type.delivery.selected_option?.value ?? "channel";
    const channelId = values.channel_id.channel?.selected_channel;
    const query = values.query_block.query.value;
    const category = values.category_block?.category?.value || "";
    const searchType = values.search_type.search_type.selected_option?.value || "all";
    const maxNumResults = Number(values.max_results.max_results.value) || 8;
    const reportTime = values.report_time.report_time.value || "09:00";
    const timezone = values.timezone.timezone.value || "UTC";

    await saveSlackConfig(payload.team.id, {
      deliveryType: deliveryType as "channel" | "dm",
      channelId,
      query,
      category,
      searchType,
      maxNumResults,
      reportTime,
      timezone,
      outputFormat: "markdown",
      model: "heavy",
      userId: payload.user.id,
      source: "slack",
    });

    await openHomeTab(payload.user.id, payload.team.id);

    return new Response(JSON.stringify({ response_action: "clear" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  return new Response("Unsupported interaction type", { status: 400 });
}
