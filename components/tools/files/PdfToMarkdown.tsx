"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileCode } from "lucide-react";
import { InputPanel, OutputPanel } from "@/components/tool-shell/ToolPanels";
import Alert from "@/components/ui/Alert";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import FileDrop from "@/components/ui/FileDrop";
import HtmlPreview from "@/components/ui/HtmlPreview";
import SegmentedControl from "@/components/ui/SegmentedControl";
import SelectedFile from "@/components/ui/SelectedFile";
import TaskProgress from "@/components/ui/TaskProgress";
import TextInput from "@/components/ui/TextInput";
import { formatBytes } from "@/lib/format-bytes";
import { plural } from "@/lib/notices";
import { PDF_MAX_BYTES, pdfErrorMessage } from "@/lib/tools/files/pdf-errors";
import type { PdfMarkdownPage } from "@/lib/tools/files/pdf-markdown.worker";
import { openPdfRenderer, type PdfRenderer } from "@/lib/tools/files/pdf-render";
import { parsePageRanges, rangeIndexes } from "@/lib/tools/files/pdf-split";
import { markdownToHtml } from "@/lib/tools/text/markdown-html";
import { runWorkerTask } from "@/lib/worker-task";

function createWorker() {
  return new Worker(new URL("../../../lib/tools/files/pdf-markdown.worker.ts", import.meta.url));
}

/** Past this, the panel shows a cut-off preview: rendering megabytes of text in one block stalls the page. */
const PREVIEW_CHARS = 100_000;

type Doc = { status: "none" } | { status: "opening" } | { status: "ready"; pages: number } | { status: "error"; error: string };

type Job =
  | { status: "idle" }
  | { status: "working"; done: number; total: number }
  | { status: "done"; markdown: string; pages: number; skipped: number }
  | { status: "error"; error: string };

const ocrLink = (
  <Link className="font-medium underline underline-offset-2" href="/tools/files/ocr-pdf">OCR PDF</Link>
);

type View = "markdown" | "preview";
const VIEWS: { id: View; label: string }[] = [
  { id: "markdown", label: "Markdown" },
  { id: "preview", label: "Preview" },
];

const muted = "font-[family-name:var(--font-ui)] text-[color:var(--text-muted)]";

export default function PdfToMarkdown() {
  const [file, setFile] = useState<File | null>(null);
  const [doc, setDoc] = useState<Doc>({ status: "none" });
  const [pagesText, setPagesText] = useState("");
  const [view, setView] = useState<View>("markdown");
  const [job, setJob] = useState<Job>({ status: "idle" });
  const renderer = useRef<PdfRenderer | null>(null);
  /** Bumped to stop a running conversion; each run checks it still owns the latest number. */
  const run = useRef(0);
  const formatCancel = useRef<(() => void) | null>(null);

  const cancelRun = useCallback(() => {
    run.current++;
    formatCancel.current?.();
    formatCancel.current = null;
  }, []);

  function selectFile(next: File | null) {
    cancelRun();
    setJob({ status: "idle" });
    setFile(next);
    if (!next) {
      setDoc({ status: "none" });
    } else if (next.size > PDF_MAX_BYTES) {
      setDoc({ status: "error", error: `This file is over ${formatBytes(PDF_MAX_BYTES)}, too big to process in the browser.` });
    } else {
      setDoc({ status: "opening" });
    }
  }

  // pdf.js opens the file once, counting pages and catching damaged or locked files; Convert reuses it.
  useEffect(() => {
    if (!file || file.size > PDF_MAX_BYTES) return;
    let cancelled = false;
    let opened: PdfRenderer | null = null;
    file
      .arrayBuffer()
      .then((buffer) => (cancelled ? null : openPdfRenderer(new Uint8Array(buffer))))
      .then((r) => {
        if (!r) return;
        if (cancelled) return r.destroy();
        opened = renderer.current = r;
        setDoc({ status: "ready", pages: r.pageCount });
      })
      .catch((err: Error) => !cancelled && setDoc({ status: "error", error: pdfErrorMessage(err.message) }));
    return () => {
      cancelled = true;
      opened?.destroy();
      renderer.current = null;
    };
  }, [file]);

  useEffect(() => cancelRun, [cancelRun]);

  const blank = !pagesText.trim();
  const parsed = useMemo(() => (doc.status === "ready" && !blank ? parsePageRanges(pagesText, doc.pages) : null), [doc, pagesText, blank]);
  // Blank means every page; a page listed twice is read once.
  const indexes = useMemo(() => {
    if (doc.status !== "ready") return null;
    if (blank) return Array.from({ length: doc.pages }, (_, i) => i);
    return parsed?.ok ? [...new Set(parsed.ranges.flatMap(rangeIndexes))] : null;
  }, [doc, blank, parsed]);
  const pagesError = parsed && !parsed.ok ? parsed.error : null;

  async function start() {
    const r = renderer.current;
    if (!r || !indexes) return;
    const id = ++run.current;
    const pages: PdfMarkdownPage[] = [];
    setJob({ status: "working", done: 0, total: indexes.length });
    try {
      for (const [n, index] of indexes.entries()) {
        const boxes = await r.textBoxes(index);
        if (run.current !== id) return;
        const [links, size] = await Promise.all([r.links(index), r.size(index)]);
        if (run.current !== id) return;
        const styled = boxes.map(({ font, ...box }) => ({ ...box, bold: font?.bold, italic: font?.italic, mono: font?.family === "mono" }));
        pages.push({ ...size, boxes: styled, links });
        setJob({ status: "working", done: n + 1, total: indexes.length });
      }
      // Headings, page numbers and running headers are judged across the whole document, so it's converted in one go.
      const task = runWorkerTask<PdfMarkdownPage[], never, string>(createWorker, pages);
      formatCancel.current = task.cancel;
      const markdown = await task.result;
      if (run.current !== id) return;
      const skipped = pages.filter((page) => page.boxes.length === 0).length;
      setJob({ status: "done", markdown, pages: pages.length - skipped, skipped });
    } catch (err) {
      if (run.current === id) setJob({ status: "error", error: pdfErrorMessage((err as Error).message) });
    } finally {
      if (run.current === id) formatCancel.current = null;
    }
  }

  const output = job.status === "done" ? job.markdown : "";
  const shown = output.length > PREVIEW_CHARS ? output.slice(0, PREVIEW_CHARS) + "…" : output;
  const html = useMemo(() => {
    if (view !== "preview" || !shown) return "";
    const result = markdownToHtml(shown);
    return result.ok ? result.output : "";
  }, [view, shown]);
  const outName = file ? file.name.replace(/(\.pdf)?$/i, ".md") : "document.md";

  return (
    <>
      <InputPanel label="PDF">
        <div className="space-y-5">
          {file ? (
            <SelectedFile
              file={file}
              onClear={() => selectFile(null)}
              detail={doc.status === "ready" ? plural(doc.pages, "page", "pages") : doc.status === "opening" ? "opening…" : undefined}
            />
          ) : (
            <FileDrop onFiles={([f]) => selectFile(f)} accept="application/pdf,.pdf" what="a PDF" />
          )}

          {doc.status === "error" && <Alert title="Couldn't open this PDF">{doc.error}</Alert>}

          <Field
            label="Pages"
            htmlFor="pdf-md-pages"
            help={
              pagesError ? (
                <span id="pdf-md-pages-error" className="text-[color:var(--error)]">
                  {pagesError}
                </span>
              ) : indexes && !blank ? (
                `${plural(indexes.length, "page", "pages")} selected.`
              ) : (
                "Leave blank for every page, or pick some, like 1-3, 5."
              )
            }
          >
            <TextInput
              id="pdf-md-pages"
              value={pagesText}
              onChange={(e) => {
                cancelRun();
                setJob({ status: "idle" });
                setPagesText(e.target.value);
              }}
              placeholder="All pages"
              disabled={doc.status !== "ready"}
              aria-invalid={Boolean(pagesError)}
              aria-describedby={pagesError ? "pdf-md-pages-error" : undefined}
              autoComplete="off"
              inputMode="numeric"
            />
          </Field>

          <Button data-tool-start variant="primary" icon={FileCode} onClick={start} disabled={!indexes || job.status === "working"}>
            Convert to Markdown
          </Button>
          <p className={`text-xs ${muted}`}>
            Conversion stays in your browser. The tool infers formatting from the PDF layout and skips images. Review the Markdown before reusing it.
          </p>
        </div>
      </InputPanel>

      <OutputPanel label="Markdown" copyText={output || undefined} outputType="markdown" download={output ? { filename: outName, mimeType: "text/markdown" } : undefined}>
        <div aria-live="polite" aria-busy={job.status === "working"}>
          {job.status === "idle" ? (
            <p className={muted}>{file ? "Choose pages if you like, then convert." : "Choose a PDF to turn into Markdown."}</p>
          ) : job.status === "working" ? (
            <TaskProgress
              label={job.done === job.total ? "Building Markdown…" : `Reading page ${job.done + 1} of ${job.total}…`}
              value={job.done === job.total ? undefined : job.done / job.total}
              onCancel={() => {
                cancelRun();
                setJob({ status: "idle" });
              }}
            />
          ) : job.status === "error" ? (
            <Alert title="Couldn't convert this PDF">{job.error}</Alert>
          ) : !output.trim() ? (
            <Alert title="No text found" tone="warn">
              These pages have no extractable text. For scanned pages, use {ocrLink} first, then convert the searchable PDF.
            </Alert>
          ) : (
            <div className="space-y-4">
              {job.skipped > 0 && (
                <Alert title={plural(job.skipped, "page skipped", "pages skipped")} tone="warn">
                  The skipped pages had no extractable text. For scanned pages, use {ocrLink} first.
                </Alert>
              )}
              <SegmentedControl label="Output view" options={VIEWS} value={view} onChange={setView} />
              {view === "preview" ? <HtmlPreview html={html} styling="prose" /> : <pre className="whitespace-pre-wrap break-words">{shown}</pre>}
              <p role="status" className={`text-xs ${muted}`}>
                {plural(output.length, "character", "characters")} from {plural(job.pages, "page", "pages")}.
                {output.length > PREVIEW_CHARS && ` Showing the first ${PREVIEW_CHARS.toLocaleString("en-US")}; Copy and Download include everything.`}
              </p>
            </div>
          )}
        </div>
      </OutputPanel>
    </>
  );
}
