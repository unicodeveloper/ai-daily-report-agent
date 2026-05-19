import { Valyu } from "valyu-js";
import { ReportConfig } from "@/lib/storage";

function createValyuClient(apiKey: string): Valyu {
  return new Valyu(apiKey);
}

export interface DeepResearchResult {
  markdown: string;
  pdfUrl?: string;
  pdfBuffer?: Buffer;
}

export async function runDeepResearch(config: ReportConfig, teamId?: string): Promise<DeepResearchResult> {
  const { getValyuApiKey } = await import("@/lib/storage");
  const apiKey = teamId ? await getValyuApiKey(teamId) : process.env.VALYU_API_KEY;

  if (!apiKey) {
    throw new Error("Valyu API key not configured. Open the App Home tab and configure your key.");
  }

  const valyu = createValyuClient(apiKey);
  const mode = config.mode ?? config.model ?? "standard";
  const outputFormats = ["markdown", "pdf"];

  const task = await valyu.deepresearch.create({
    query: config.query,
    mode,
    outputFormats,
    search: {
      searchType: config.searchType ?? "all",
      category: config.category || undefined,
    },
  } as any);

  const taskId = (task as any).deepresearch_id || (task as any).id || (task as any).task_id;
  const result = await valyu.deepresearch.wait(taskId, {
    onProgress: (status) => {
      console.log("Valyu DeepResearch progress", status);
    },
  });

  const markdown = typeof result.output === "string" ? result.output : JSON.stringify(result.output ?? "");
  const pdfUrl = result.pdf_url;
  let pdfBuffer: Buffer | undefined;

  if (pdfUrl) {
    const response = await fetch(pdfUrl);
    if (!response.ok) {
      throw new Error(`Failed to download PDF from Valyu: ${response.status} ${response.statusText}`);
    }
    pdfBuffer = Buffer.from(await response.arrayBuffer());
  }

  if (!markdown && (result as any).error) {
    throw new Error(((result as any).error?.message as string) ?? "Valyu returned an error.");
  }

  return { markdown, pdfUrl, pdfBuffer };
}

export async function runPreview(config: ReportConfig, teamId?: string) {
  const { getValyuApiKey } = await import("@/lib/storage");
  const apiKey = teamId ? await getValyuApiKey(teamId) : process.env.VALYU_API_KEY;

  if (!apiKey) {
    throw new Error("Valyu API key not configured. Open the App Home tab and configure your key.");
  }

  const valyu = createValyuClient(apiKey);
  const response = await valyu.search(config.query, {
    searchType: config.searchType ?? "all",
    maxNumResults: Math.min(config.maxNumResults ?? 8, 8),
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
