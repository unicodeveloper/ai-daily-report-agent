import { tool } from "ai";
import { z } from "zod";
import { runDeepResearch } from "@/lib/valyu";

export const tools = {
  deepResearch: tool({
    description: "Use this tool to run a Valyu deep research task and return a markdown report.",
    inputSchema: z.object({
      query: z.string().describe("The topic or category to analyze."),
      maxNumResults: z.number().optional(),
      mode: z.enum(["fast", "standard", "lite", "heavy", "max"]).optional(),
    }),
    execute: async ({ query, maxNumResults = 8, mode = "standard" }) => {
      const reportResult = await runDeepResearch({
        id: "agent-tool",
        deliveryType: "channel",
        query,
        category: undefined,
        searchType: "all",
        maxNumResults,
        reportTime: "09:00",
        timezone: "UTC",
        mode,
        model: undefined,
        source: "slack",
        paused: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return { report: reportResult.markdown };
    },
  }),
};
