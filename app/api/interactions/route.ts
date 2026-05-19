import { addReport, getReport, updateReport, deleteReport, setValyuApiKey, getValyuApiKey } from "@/lib/storage";
import { buildConfigModal, buildDeleteConfirmationModal, buildValyuKeyModal, openHomeTab, getSlackClient } from "@/lib/slack";
import { triggerReportPreview } from "@/lib/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parsePayload(body: string) {
  const params = new URLSearchParams(body);
  const payload = params.get("payload");
  const command = params.get("command");
  return { payload: payload ? JSON.parse(payload) : undefined, command, params };
}

function missingTeamIdResponse() {
  return new Response("Missing team_id", { status: 400 });
}

export async function POST(request: Request) {
  const body = await request.text();
  const { payload, command, params } = parsePayload(body);

  if (command === "/valyu-setup") {
    const teamId = params.get("team_id");
    const triggerId = params.get("trigger_id");
    if (!teamId) {
      return missingTeamIdResponse();
    }
    if (!triggerId) {
      return new Response("Missing trigger_id", { status: 400 });
    }

    const view = buildConfigModal(null);
    const client = await getSlackClient(teamId);
    await client.views.open({ trigger_id: triggerId, view });
    return new Response("", { status: 200 });
  }

  if (!payload) {
    return new Response("Unsupported interaction", { status: 400 });
  }

  const teamId = payload.team?.id;
  if (!teamId) {
    return missingTeamIdResponse();
  }

  if (payload.type === "block_actions") {
    const action = payload.actions?.[0];
    if (!action) {
      return new Response("No action found", { status: 400 });
    }

    if (action.action_id?.startsWith("report_actions_")) {
      const reportId = action.action_id.replace("report_actions_", "");
      const selectedValue = action.selected_option?.value;

      if (selectedValue === "edit") {
        try {
          const report = await getReport(teamId, reportId);
          if (!report) {
            return new Response(
              JSON.stringify({
                response_type: "ephemeral",
                text: "Report not found.",
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          }
          const view = buildConfigModal(report, reportId);
          const client = await getSlackClient(teamId);
          await client.views.open({ trigger_id: payload.trigger_id, view });
        } catch (error) {
          console.error("Failed to open edit report modal:", error);
          return new Response(
            JSON.stringify({
              response_type: "ephemeral",
              text: error instanceof Error ? error.message : "Failed to open modal.",
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("", { status: 200 });
      }

      if (selectedValue === "pause" || selectedValue === "resume") {
        try {
          const report = await getReport(teamId, reportId);
          if (!report) {
            return new Response(
              JSON.stringify({
                response_type: "ephemeral",
                text: "Report not found.",
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          }
          await updateReport(teamId, reportId, { paused: selectedValue === "pause" });
          await openHomeTab(payload.user.id, teamId);
        } catch (error) {
          console.error("Failed to toggle pause:", error);
          return new Response(
            JSON.stringify({
              response_type: "ephemeral",
              text: error instanceof Error ? error.message : "Failed to toggle pause.",
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("", { status: 200 });
      }

      if (selectedValue === "delete") {
        try {
          const report = await getReport(teamId, reportId);
          if (!report) {
            return new Response(
              JSON.stringify({
                response_type: "ephemeral",
                text: "Report not found.",
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          }
          const view = buildDeleteConfirmationModal(reportId, report.title || "Untitled Report");
          const client = await getSlackClient(teamId);
          await client.views.open({ trigger_id: payload.trigger_id, view });
        } catch (error) {
          console.error("Failed to open delete confirmation:", error);
          return new Response(
            JSON.stringify({
              response_type: "ephemeral",
              text: error instanceof Error ? error.message : "Failed to open modal.",
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("", { status: 200 });
      }
    }

    if (action.action_id === "add_report") {
      try {
        const view = buildConfigModal(null);
        const client = await getSlackClient(teamId);
        await client.views.open({ trigger_id: payload.trigger_id, view });
      } catch (error) {
        console.error("Failed to open add report modal:", error);
        return new Response(
          JSON.stringify({
            response_type: "ephemeral",
            text: error instanceof Error ? error.message : "Failed to open modal.",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("", { status: 200 });
    }

    if (action.action_id === "preview_report") {
      try {
        await triggerReportPreview(teamId, payload.user.id);
      } catch (error) {
        console.error("Failed to send preview:", error);
        const slackError = error as { data?: { error?: string; needed?: string } };
        const hint =
          slackError.data?.error === "missing_scope"
            ? ` Missing scope(s): ${slackError.data.needed ?? "im:write"}. Reinstall the app after adding scopes.`
            : "";
        return new Response(
          JSON.stringify({
            response_type: "ephemeral",
            text: `${error instanceof Error ? error.message : "Preview failed."}${hint}`,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("", { status: 200 });
    }

    if (action.action_id === "configure_valyu_key") {
      try {
        const existingKey = await getValyuApiKey(teamId);
        const view = buildValyuKeyModal(!!existingKey);
        const client = await getSlackClient(teamId);
        await client.views.open({ trigger_id: payload.trigger_id, view });
      } catch (error) {
        console.error("Failed to open Valyu key modal:", error);
        return new Response(
          JSON.stringify({
            response_type: "ephemeral",
            text: error instanceof Error ? error.message : "Failed to open modal.",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("", { status: 200 });
    }
  }

  if (payload.type === "view_submission" && payload.view.callback_id === "valyu_config") {
    const values = payload.view.state.values;
    const deliveryType = values.delivery_type.delivery.selected_option?.value ?? "channel";
    const channelId =
      values.channel_id.channel?.selected_conversation ||
      values.channel_id.channel?.selected_channel ||
      values.channel_id.channel?.value;
    const query = values.query_block.query.value;
    const title = values.title_block?.title?.value || "";
    const mode = values.mode_block.mode.selected_option?.value || "standard";
    const reportTime = values.report_time.report_time.value || "09:00";
    const timezone = values.timezone.timezone.value || "UTC";
    const useSlackTimezone = !!(values.use_slack_tz_block?.use_slack_tz?.selected_options && values.use_slack_tz_block.use_slack_tz.selected_options.length > 0);

    if (deliveryType === "channel" && !channelId) {
      return new Response(
        JSON.stringify({
          response_action: "errors",
          errors: {
            channel_id: "Please select a channel when delivery is set to Channel.",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }

    const metadata = payload.view.private_metadata ? JSON.parse(payload.view.private_metadata) : {};
    const reportId = metadata.reportId;

    const reportData = {
      deliveryType: deliveryType as "channel" | "dm",
      channelId,
      query,
      title,
      category: "",
      searchType: "all" as const,
      maxNumResults: 8,
      reportTime,
      timezone,
      mode,
      useSlackTimezone,
      model: undefined,
      userId: payload.user.id,
      source: "slack" as const,
      paused: false,
    };

    if (reportId) {
      await updateReport(teamId, reportId, reportData);
    } else {
      await addReport(teamId, reportData);
    }

    await openHomeTab(payload.user.id, teamId);

    return new Response(JSON.stringify({ response_action: "clear" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  if (payload.type === "view_submission" && payload.view.callback_id === "delete_report_confirm") {
    const metadata = JSON.parse(payload.view.private_metadata);
    const reportId = metadata.reportId;

    await deleteReport(teamId, reportId);
    await openHomeTab(payload.user.id, teamId);

    return new Response(JSON.stringify({ response_action: "clear" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  if (payload.type === "view_submission" && payload.view.callback_id === "valyu_api_key_config") {
    const values = payload.view.state.values;
    const apiKey = values.valyu_key_block?.valyu_api_key?.value?.trim();

    if (!apiKey) {
      return new Response(
        JSON.stringify({
          response_action: "errors",
          errors: {
            valyu_key_block: "Please enter a valid Valyu API key.",
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    }

    await setValyuApiKey(teamId, apiKey);
    await openHomeTab(payload.user.id, teamId);

    return new Response(JSON.stringify({ response_action: "clear" }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  }

  return new Response("Unsupported interaction type", { status: 400 });
}
