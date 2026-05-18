import { tool } from "ai";
import { z } from "zod";
import { runDeepResearch } from "@/lib/valyu";

export const tools = {
  deepResearch: tool({
    description: "Use this tool to run a Valyu deep research task and return a markdown report.",
    inputSchema: z.object({
      query: z.string().describe("The topic or category to analyze."),
      maxNumResults: z.number().optional(),
      outputFormat: z.enum(["markdown", "pdf"]).optional(),
    }),
    execute: async ({ query, maxNumResults = 8, outputFormat = "markdown" }) => {
      const report = await runDeepResearch({
        deliveryType: "channel",
        query,
        category: undefined,
        searchType: "all",
        maxNumResults,
        reportTime: "09:00",
        timezone: "UTC",
        outputFormat,
        model: "heavy",
        source: "slack",
      });
      return { report };
    },
  }),
};
