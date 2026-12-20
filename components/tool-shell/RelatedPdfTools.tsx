import Link from "next/link";
import { getToolById, toolHref } from "@/registry";

type NextStep = readonly [toolId: string, reason: string];

const nextSteps: Record<string, readonly NextStep[] | undefined> = {
  "pdf-editor": [
    ["pdf-page-organizer", "Reorder or duplicate pages in the edited PDF."],
    ["pdf-compressor", "Shrink the edited PDF before sending it."],
  ],
  "redact-pdf": [
    ["pdf-metadata-editor", "Review document properties such as the title and author before sharing."],
  ],
  "pdf-watermark": [
    ["pdf-compressor", "Shrink the watermarked copy if it is too large to send."],
  ],
  "pdf-to-image": [
    ["images-to-pdf", "Combine selected images into one PDF."],
  ],
  "pdf-to-text": [
    ["ocr-pdf", "Make a scanned PDF searchable before extracting its text."],
    ["text-cleaner", "Tidy whitespace and line breaks in the extracted text."],
  ],
  "ocr-pdf": [
    ["pdf-to-text", "Extract selectable text from a searchable PDF as a plain-text file."],
    ["pdf-to-markdown", "Turn the searchable PDF into Markdown for notes or documentation."],
  ],
  "pdf-to-markdown": [
    ["ocr-pdf", "Add selectable text to scanned pages before converting them."],
    ["markdown-html-converter", "Convert the resulting Markdown into HTML."],
  ],
  "images-to-pdf": [
    ["ocr-pdf", "Make text in photographed pages searchable."],
  ],
  "scan-to-pdf": [
    ["ocr-pdf", "Make the scanned pages searchable."],
    ["pdf-compressor", "Shrink the scan before attaching it to a message."],
  ],
  "html-to-pdf": [
    ["pdf-page-numbers", "Add page numbers to a printed PDF."],
  ],
  "pdf-page-organizer": [
    ["pdf-page-numbers", "Number the pages after settling their order."],
  ],
  "remove-pdf-pages": [
    ["pdf-page-organizer", "Reorder the remaining pages."],
  ],
  "crop-pdf": [
    ["ocr-pdf", "Make the cropped scan searchable."],
  ],
  "rotate-pdf": [
    ["ocr-pdf", "Make the scan searchable after turning the pages upright."],
  ],
  "pdf-page-numbers": [
    ["pdf-compressor", "Shrink a large numbered PDF before sharing it."],
  ],
  "pdf-splitter": [
    ["pdf-merger", "Put selected parts back together as a new PDF."],
  ],
  "pdf-merger": [
    ["pdf-page-numbers", "Number pages across the combined document."],
    ["pdf-compressor", "Reduce the combined file size before sending it."],
  ],
  "pdf-compressor": [
    ["pdf-splitter", "Break the PDF into parts if it is still too large to attach."],
  ],
  "pdf-metadata-editor": [
    ["redact-pdf", "Remove sensitive text or images that are visible on the pages."],
  ],
};

export default function RelatedPdfTools({ toolId }: { toolId: string }) {
  const links = (nextSteps[toolId] ?? []).flatMap(([id, reason]) => {
    const tool = getToolById(id);
    return tool ? [{ id, title: tool.title, href: toolHref(tool), reason }] : [];
  });
  if (!links.length) return null;

  return (
    <section aria-labelledby="related-tools-title" className="mt-12 max-w-prose border-t border-[color:var(--border)] pt-8">
      <h2 id="related-tools-title" className="mb-3 text-xl font-semibold">Related tools</h2>
      <ul className="divide-y divide-[color:var(--border)]">
        {links.map(({ id, title, href, reason }) => (
          <li key={id}>
            <Link
              href={href}
              prefetch={false}
              className="block rounded-sm py-3 font-[family-name:var(--font-ui)] text-sm transition-colors hover:bg-[color:var(--surface-raised)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--accent)]"
            >
              <span className="font-medium text-[color:var(--accent-text)]">{title}</span>
              <span className="mt-1 block text-[color:var(--text-muted)]">{reason}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
