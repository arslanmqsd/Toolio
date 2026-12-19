"use client";

import { useRef, useState, type DragEvent } from "react";
import { Upload } from "lucide-react";

interface FileDropProps {
  onFiles: (files: File[]) => void;
  /** Passed to the file input, e.g. "image/*" or ".csv". */
  accept?: string;
  multiple?: boolean;
  /** Short description of what to drop, e.g. "a file" or "images". */
  what?: string;
  /** One slim row instead of a tall zone, for sitting under a text field. */
  compact?: boolean;
}

/** Drop zone plus file picker. Files never leave the browser. */
export default function FileDrop({
  onFiles,
  accept,
  multiple = false,
  what = multiple ? "files" : "a file",
  compact = false,
}: FileDropProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function take(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    take(e.dataTransfer.files);
  }

  return (
    <div
      title={compact ? "Processed in your browser. Nothing is uploaded." : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      // Ignore leave events fired when the pointer moves onto a child.
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={onDrop}
      // The whole zone is a click target; the inner button is the keyboard route.
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (target !== inputRef.current && !target.closest("button")) inputRef.current?.click();
      }}
      className={`flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed text-center text-sm ${
        compact ? "px-3 py-2" : "flex-col p-8"
      } ${
        dragging ? "border-[color:var(--accent)] bg-[color:color-mix(in_srgb,var(--accent)_8%,transparent)]" : "border-[color:var(--border)]"
      }`}
    >
      <Upload aria-hidden className={`${compact ? "h-4 w-4" : "h-6 w-6"} text-[color:var(--text-muted)]`} />
      <p>
        Drop {what} here or{" "}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          aria-label={`Choose ${what}`}
          className="touch-target inline-flex items-center justify-center text-[color:var(--accent-text)] underline">
          choose {multiple ? "files" : "one"}
        </button>
      </p>
      {!compact && <p className="text-xs text-[color:var(--text-muted)]">Processed in your browser. Nothing is uploaded.</p>}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
