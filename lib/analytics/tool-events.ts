import { getToolById } from "@/registry";

export const TOOL_EVENT_PATH = "/api/tool-events";
export const TOOL_EVENT_MAX_BYTES = 128;

const measuredTools = new Set(["json-formatter", "csv-cleaner", "word-counter", "ocr-pdf"]);

export type ToolEventKind = "start" | "complete" | "download";

export interface ToolEvent {
  toolId: string;
  event: ToolEventKind;
}

export function parseToolEvent(input: unknown): ToolEvent | null {
  if (typeof input !== "object" || input === null || Object.keys(input).length !== 2) return null;

  const { toolId, event } = input as Partial<ToolEvent>;
  if (typeof toolId !== "string" || !getToolById(toolId)) return null;
  if (event === "download" || ((event === "start" || event === "complete") && measuredTools.has(toolId))) {
    return { toolId, event };
  }
  return null;
}
