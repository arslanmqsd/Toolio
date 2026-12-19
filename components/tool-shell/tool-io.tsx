"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useWorkbench } from "@/components/workbench/context";
import { getToolById, type ToolConfig } from "@/registry";
import { sendToolEvent } from "@/lib/analytics/send-tool-event";
import type { ToolEventKind } from "@/lib/analytics/tool-events";
import { saveFile } from "@/lib/save-file";

interface ToolInput {
  /** Replaces the tool's main input with outside data. */
  fill: (value: string) => void;
  /** The main input's current value. */
  read: () => string;
}

// These tools already record explicit input and job events.
const explicitEvents = new Set(["json-formatter", "csv-cleaner", "word-counter", "ocr-pdf"]);

interface ToolIOContextValue {
  analyticsEnabled: boolean;
  recordCatalogEvent: (event: "start" | "complete") => void;
  tool: ToolConfig;
  recordEvent: (event: ToolEventKind) => void;
  /** Whether the tool has registered a main input that outside data can fill. */
  hasInput: boolean;
  register: (input: ToolInput) => () => void;
  fill: (value: string) => void;
  /** The main input's current value, or null when the tool has none registered. */
  read: () => string | null;
}

const ToolIOContext = createContext<ToolIOContextValue | null>(null);

/** Connects a tool page to the workbench: its input can be filled from outside, its output sent on. */
interface ToolIOProviderProps {
  toolId: string;
  analyticsEnabled: boolean;
  children: ReactNode;
}

export function ToolIOProvider({ toolId, analyticsEnabled, children }: ToolIOProviderProps) {
  const tool = getToolById(toolId);
  if (!tool) throw new Error(`Unknown tool "${toolId}".`);

  const input = useRef<ToolInput | null>(null);
  const [hasInput, setHasInput] = useState(false);

  const register = useCallback((next: ToolInput) => {
    input.current = next;
    setHasInput(true);
    return () => {
      if (input.current === next) input.current = null;
      setHasInput(false);
    };
  }, []);

  const fill = useCallback((value: string) => input.current?.fill(value), []);
  const read = useCallback(() => input.current?.read() ?? null, []);

  const seenEvents = useRef(new Set<ToolEventKind>());
  const recordEvent = useCallback((event: ToolEventKind) => {
    const seen = seenEvents.current;
    if (!analyticsEnabled || seen.has(event) || (event === "complete" && !seen.has("start"))) return;
    seen.add(event);
    sendToolEvent({ toolId, event });
  }, [analyticsEnabled, toolId]);

  const recordCatalogEvent = useCallback((event: "start" | "complete") => {
    if (!explicitEvents.has(toolId)) recordEvent(event);
  }, [recordEvent, toolId]);

  const context = useMemo(
    () => ({ tool, hasInput, register, fill, read, recordEvent, recordCatalogEvent, analyticsEnabled }),
    [tool, hasInput, register, fill, read, recordEvent, recordCatalogEvent, analyticsEnabled],
  );
  return <ToolIOContext.Provider value={context}>{children}</ToolIOContext.Provider>;
}

/** The current tool page's I/O, or null outside a tool page. */
export function useToolIO(): ToolIOContextValue | null {
  return useContext(ToolIOContext);
}

/** Report a committed successful result. The result is only a React dependency. */
export function useCatalogResult(result: unknown) {
  const recordEvent = useToolIO()?.recordCatalogEvent;
  useEffect(() => {
    if (result != null && result !== false && result !== "") recordEvent?.("complete");
  }, [recordEvent, result]);
}

/** Initiate the download before recording it. Only the tool ID and event type are sent. */
export function useToolDownload() {
  const recordEvent = useToolIO()?.recordEvent;
  return useCallback((...file: Parameters<typeof saveFile>) => {
    saveFile(...file);
    recordEvent?.("download");
  }, [recordEvent]);
}

/**
 * State for a tool's main input, like `useState(initial)`, that the workbench can fill: from a
 * "Use pasted …" banner, or straight away when another tool sent data here or a saved snippet was loaded. `onFill` runs on
 * outside fills, with the new value, e.g. to switch the tool back to the mode that shows this input.
 */
export function useToolInput(initial: string, onFill?: (value: string) => void) {
  const io = useToolIO();
  const { workbench, clearWorkbench } = useWorkbench();
  const origin = workbench.origin;
  const sentHere =
    (origin?.kind === "send" || origin?.kind === "snippet") && io !== null && origin.to === io.tool.id
      ? workbench.value
      : null;

  const [value, setValue] = useState(() => sentHere ?? initial);

  // Data sent here has been used; clear it so going back and forth doesn't apply it again.
  const consumedSend = useRef(sentHere !== null);
  useEffect(() => {
    if (!consumedSend.current) return;
    consumedSend.current = false;
    io?.recordCatalogEvent("start");
    onFill?.(value);
    clearWorkbench();
    // Runs once on mount, for the value read in the initializer above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onFillRef = useRef(onFill);
  onFillRef.current = onFill;
  const valueRef = useRef(value);
  valueRef.current = value;
  const register = io?.register;
  const recordCatalogEvent = io?.recordCatalogEvent;
  useEffect(
    () =>
      register?.({
        fill: (next) => {
          if (next.trim()) recordCatalogEvent?.("start");
          setValue(next);
          onFillRef.current?.(next);
        },
        read: () => valueRef.current,
      }),
    [register, recordCatalogEvent],
  );

  return [value, setValue] as const;
}
