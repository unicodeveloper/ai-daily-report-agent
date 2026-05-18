import { Valyu } from "valyu-js";
import { SlackConfig } from "@/lib/storage";

const valyu = new Valyu(process.env.VALYU_API_KEY ?? "");

export async function runDeepResearch(config: SlackConfig) {
  if (!process.env.VALYU_API_KEY) {
    throw new Error("VALYU_API_KEY is required to run deep research.");
  }

  const task = await valyu.deepresearch.create({
    query: config.query,
    model: config.model ?? "heavy",
    outputFormats: [config.outputFormat ?? "markdown"],
    maxNumResults: config.maxNumResults,
    searchType: config.searchType,
    category: config.category || undefined,
  } as any);

  const taskId = (task as any).deepresearch_id || (task as any).id || (task as any).task_id;
  const result = await valyu.deepresearch.wait(taskId, {
    onProgress: (status) => {
      console.log("Valyu DeepResearch progress", status);
    },
  });

  if (result.output) {
    return result.output;
  }

  if ((result as any).error) {
    throw new Error(((result as any).error?.message as string) ?? "Valyu returned an error.");
  }

  return "No DeepResearch output was produced.";
}

export async function runPreview(config: SlackConfig) {
  if (!process.env.VALYU_API_KEY) {
    throw new Error("VALYU_API_KEY is required to run deep research preview.");
  }

  const response = await valyu.search(config.query, {
    searchType: config.searchType,
    maxNumResults: Math.min(config.maxNumResults, 8),
    responseLength: "short",
    category: config.category || undefined,
  } as any);

  if (!response.success) {
    throw new Error(response.error || "Valyu preview search failed.");
  }

  const lines = response.results.slice(0, 3).map((result: any, index: number) => {
    return `*${index + 1}. ${result.title || result.source || "Result"}*\n${(result.description || result.abstract || result.content || "No preview available.").toString().slice(0, 250)}${(result.description || result.abstract || result.content) ? "" : ""}`;
  });

  return lines.length ? lines.join("\n\n") : "No preview results available.";
}
