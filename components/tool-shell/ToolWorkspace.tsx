"use client";

import type { ReactNode, SyntheticEvent } from "react";
import { useToolIO } from "./tool-io";

export default function ToolWorkspace({ children }: { children: ReactNode }) {
  const io = useToolIO();

  function start(event: SyntheticEvent) {
    if (event.isTrusted) io?.recordCatalogEvent("start");
  }

  return (
    <div
      data-tool-analytics={io?.analyticsEnabled ? "catalog" : undefined}
      className="grid grid-cols-1 gap-[var(--panel-gap)] lg:grid-cols-[repeat(var(--shell-columns),minmax(0,1fr))]"
      onChangeCapture={(event) => {
        if (event.target instanceof Element && event.target.matches("input, textarea, select")) start(event);
      }}
      onDropCapture={(event) => {
        if (event.dataTransfer.files.length) start(event);
      }}
      onKeyDownCapture={(event) => {
        const radio = event.target instanceof Element && event.target.closest('[role="radio"]');
        if (radio && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) {
          start(event);
        }
      }}
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest('[data-tool-start], [role="radio"]:not([aria-checked="true"])')) start(event);
      }}
    >
      {children}
    </div>
  );
}
