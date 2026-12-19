import { TOOL_EVENT_PATH, type ToolEvent } from "./tool-events";

export function sendToolEvent(event: ToolEvent) {
  const privacy = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (privacy.globalPrivacyControl || privacy.doNotTrack === "1") return;

  // Construct the wire payload here so no extra properties can reach the collector.
  void fetch(TOOL_EVENT_PATH, {
    method: "POST",
    body: JSON.stringify({ toolId: event.toolId, event: event.event }),
    headers: { "content-type": "application/json" },
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => {
    // Analytics is best effort and never changes the tool result.
  });
}
