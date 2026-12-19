import { getToolById } from "@/registry";

export const TOOL_EVENT_PATH = "/api/tool-events";
export const TOOL_EVENT_MAX_BYTES = 128;

export type ToolEventKind = "start" | "complete" | "download";

export interface ToolEvent {
  toolId: string;
  event: ToolEventKind;
}

export function parseToolEvent(input: unknown): ToolEvent | null {
  if (typeof input !== "object" || input === null || Object.keys(input).length !== 2) return null;

  const { toolId, event } = input as Partial<ToolEvent>;
  if (typeof toolId !== "string" || !getToolById(toolId)) return null;
  if (event === "start" || event === "complete" || event === "download") {
    return { toolId, event };
  }
  return null;
}
