import { serveWorkerTask } from "@/lib/worker-task";
import { attachLinks, pdfToMarkdown, type MdLink, type MdPage } from "./pdf-markdown";

export type PdfMarkdownPage = MdPage & { links: MdLink[] };

serveWorkerTask<PdfMarkdownPage[], never, string>(async (pages) =>
  pdfToMarkdown(pages.map(({ links, ...page }) => ({ ...page, boxes: attachLinks(page.boxes, links) }))),
);
