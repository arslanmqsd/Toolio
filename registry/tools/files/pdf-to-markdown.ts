import type { ToolConfig } from "@/registry/types";

const pdfToMarkdown: ToolConfig = {
  id: "pdf-to-markdown",
  category: "files",
  title: "PDF to Markdown",
  description: "Convert PDF text to Markdown with headings, lists, simple tables, and links. Choose pages, preview, and download a Markdown file.",
  keywords: ["pdf to markdown", "pdf to md", "convert pdf to markdown", "pdf markdown converter", "pdf for llm", "pdf to md file", "extract markdown from pdf"],
  actions: ["convert", "extract"],
  consumes: [],
  produces: ["markdown"],
};

export default pdfToMarkdown;
