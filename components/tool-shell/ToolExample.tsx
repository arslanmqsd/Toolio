import Link from "next/link";
import type { ReactNode } from "react";

interface Sample {
  label: string;
  text: string;
}

interface Example {
  title: string;
  instruction: string;
  input: Sample;
  output: Sample;
  download?: { href: string; label: string };
  tip: ReactNode;
}

const examples: Record<string, Example | undefined> = {
  "json-formatter": {
    title: "Read a compact order response",
    instruction: "Paste the response into JSON input. Choose Format and 2 spaces to put each field on its own line.",
    input: { label: "Compact JSON", text: '{"id":42,"status":"shipped"}' },
    output: { label: "Formatted JSON", text: '{\n  "id": 42,\n  "status": "shipped"\n}' },
    tip: "If an extra comma makes the JSON invalid, use the reported line and column to find it.",
  },
  "csv-cleaner": {
    title: "Clean a contact export before importing it",
    instruction: "Paste the CSV with the default settings. The cleaner trims spaces, removes the empty row, and drops the unnamed column because every value in it is blank.",
    input: { label: "Before cleaning", text: "Name,Email,\n Ada , ada@example.com ,\n,,\n Sam , sam@example.com ," },
    output: { label: "Cleaned CSV", text: "Name,Email\nAda,ada@example.com\nSam,sam@example.com" },
    tip: "If the export also repeats entire rows, enable Remove duplicate rows, keeping the first.",
  },
  "word-counter": {
    title: "Count words and characters in a short message",
    instruction: "Paste both lines into the text box to check a draft against a word or character limit.",
    input: { label: "Draft message", text: "Draft ready.\nShip today!" },
    output: { label: "Expected counts", text: "Words: 4\nCharacters: 24\nCharacters without spaces: 21\nSentences: 2\nLines: 2" },
    tip: "Spaces between words and the line break count toward Characters. Characters without spaces excludes that whitespace and still includes punctuation.",
  },
  "pdf-to-markdown": {
    title: "Convert one page of release notes to Markdown",
    instruction: "Download the sample PDF and choose it in the PDF panel. Leave Pages blank and select Convert to Markdown. Compare your result with the expected output, then open Preview to see the formatting.",
    input: {
      label: "Text in the sample PDF",
      text: "Release Notes\n\nThe release checklist records each task and its owner.\n\nTask           Owner\nCheck draft    Ada\nPublish notes  Ben\n\n• Check spelling\n• Share the notes",
    },
    output: {
      label: "Expected Markdown",
      text: "# Release Notes\n\nThe release checklist records each task and its owner.\n\n| Task | Owner |\n| --- | --- |\n| Check draft | Ada |\n| Publish notes | Ben |\n\n- Check spelling\n- Share the notes",
    },
    download: { href: "/examples/release-notes.pdf", label: "Download the sample release notes PDF" },
    tip: (
      <>
        If you can&apos;t select text in your PDF because it&apos;s a scan, make it searchable with{" "}
        <Link className="font-medium underline underline-offset-2" href="/tools/files/ocr-pdf">OCR PDF</Link>{" "}
        first, then use the searchable copy here.
      </>
    ),
  },
  "ocr-pdf": {
    title: "Make a scanned return slip searchable",
    instruction: "Download the sample and drop it into the PDF box. Choose English, then select Make searchable. Open the downloaded PDF and search for “24 December”.",
    input: { label: "Text on the scanned image", text: "LIBRARY RETURN SLIP\nReturn by 24 December" },
    output: { label: "Expected recognised text", text: "LIBRARY RETURN SLIP\nReturn by 24 December" },
    download: { href: "/examples/scanned-return-slip.pdf", label: "Download the scanned sample PDF" },
    tip: (
      <>
        Check the recognised text against the scan, especially dates and numbers. If you can already select the text in your original PDF, use{" "}
        <Link className="font-medium underline underline-offset-2" href="/tools/files/pdf-to-text">PDF to Text</Link>{" "}
        to extract it.
      </>
    ),
  },
};

function ExamplePanel({ label, text }: Sample) {
  return (
    <figure className="min-w-0 rounded-[var(--panel-radius)] border border-[color:var(--border)]">
      <figcaption className="border-b border-[color:var(--border)] px-4 py-2 text-sm font-medium">{label}</figcaption>
      <pre className="overflow-x-auto p-4 font-[family-name:var(--font-output)] text-sm"><code>{text}</code></pre>
    </figure>
  );
}

export default function ToolExample({ toolId }: { toolId: string }) {
  const example = examples[toolId];
  if (!example) return null;

  return (
    <section aria-labelledby="tool-example-title" className="mt-12 space-y-4 border-t border-[color:var(--border)] pt-8">
      <h2 id="tool-example-title" className="text-xl font-semibold">{example.title}</h2>
      <p className="max-w-prose text-sm leading-relaxed text-[color:var(--text-muted)]">{example.instruction}</p>
      {example.download && (
        <a
          href={example.download.href}
          download
          className="inline-block text-sm font-medium text-[color:var(--accent-text)] underline underline-offset-2"
        >
          {example.download.label}
        </a>
      )}
      <div className="grid gap-[var(--panel-gap)] sm:grid-cols-2">
        <ExamplePanel {...example.input} />
        <ExamplePanel {...example.output} />
      </div>
      <p className="max-w-prose text-sm leading-relaxed text-[color:var(--text-muted)]">{example.tip}</p>
    </section>
  );
}
