import { describe, expect, it } from "vitest";
import { attachLinks, pdfToMarkdown, toLines, type MdBox, type MdPage } from "./pdf-markdown";

type Style = Partial<Omit<MdBox, "str" | "y">>;

/** One piece of text: `y` is its top, at body size (11) unless `height` says otherwise. Width is a rough 0.5 em per character. */
const box = (str: string, y: number, style: Style = {}): MdBox => {
  const height = style.height ?? 11;
  return { x: 72, width: str.length * height * 0.5, height, ...style, str, y };
};

/** Body lines starting at `y`, one under the other at normal spacing. */
const lines = (texts: string[], y: number, style: Style = {}) => texts.map((t, i) => box(t, y + i * 13, style));

const page = (boxes: MdBox[], height = 792): MdPage => ({ width: 612, height, boxes });
const md = (...pages: MdBox[][]) => pdfToMarkdown(pages.map((b) => page(b)));

describe("pdfToMarkdown", () => {
  it("joins a paragraph's lines and separates paragraphs by their gap", () => {
    expect(md([...lines(["The first line of a", "paragraph goes on."], 100), ...lines(["A second paragraph."], 140)])).toBe(
      "The first line of a paragraph goes on.\n\nA second paragraph.\n",
    );
  });

  it("makes headings from text bigger than the body, biggest first", () => {
    const out = md([box("Annual Report", 80, { height: 26 }), box("Overview", 120, { height: 18 }), ...lines(["Body text here.", "More body text."], 150), box("Details", 200, { height: 18 })]);
    expect(out).toBe("# Annual Report\n\n## Overview\n\nBody text here. More body text.\n\n## Details\n");
  });

  it("joins a heading that wraps onto two lines", () => {
    expect(md([box("A Very Long Title That", 80, { height: 24 }), box("Wraps Onto Two Lines", 108, { height: 24 }), ...lines(["Body text that is clearly longer than the title above it,", "as body text normally is in a real document."], 150)])).toMatch(
      /^# A Very Long Title That Wraps Onto Two Lines\n/,
    );
  });

  it("reads a short bold line on its own as a heading", () => {
    const out = md([...lines(["Intro text."], 100), box("Payment terms", 130, { bold: true }), ...lines(["Net thirty days."], 150)]);
    expect(out).toBe("Intro text.\n\n# Payment terms\n\nNet thirty days.\n");
  });

  it("keeps bold and italic words inside a paragraph", () => {
    const out = md([box("This is", 100), box("very", 100, { x: 112, bold: true }), box("important", 100, { x: 140, italic: true }), box("indeed.", 100, { x: 192 })]);
    expect(out).toBe("This is **very** *important* indeed.\n");
  });

  it("turns bullets into a list and keeps nesting from the indent", () => {
    const out = md([box("• Fruit", 100), box("◦ Apples", 113, { x: 90 }), box("◦ Pears", 126, { x: 90 }), box("• Vegetables", 139)]);
    expect(out).toBe("- Fruit\n    - Apples\n    - Pears\n- Vegetables\n");
  });

  it("keeps numbered lists numbered and joins wrapped items", () => {
    const out = md([box("1. Open the file and", 100), box("check the totals.", 113, { x: 86 }), box("2. Save it.", 126)]);
    expect(out).toBe("1. Open the file and check the totals.\n2. Save it.\n");
  });

  it("keeps letter markers as text after a dash", () => {
    expect(md([box("a) First", 100), box("b) Second", 113)])).toBe("- a) First\n- b) Second\n");
  });

  it("handles a bullet in its own piece", () => {
    expect(md([box("•", 100), box("Loose bullet", 100, { x: 86 })])).toBe("- Loose bullet\n");
  });

  it("makes a table from text lined up in columns", () => {
    const row = (y: number, a: string, b: string, c: string, bold = false) => [box(a, y, { bold }), box(b, y, { x: 250, bold }), box(c, y, { x: 420, bold })];
    const out = md([...row(100, "Item", "Qty", "Price", true), ...row(113, "Widget", "240", "$4,812.50"), ...row(126, "Gadget", "3", "$9.99")]);
    expect(out).toBe("| Item | Qty | Price |\n| --- | --- | --- |\n| Widget | 240 | $4,812.50 |\n| Gadget | 3 | $9.99 |\n");
  });

  it("adds a wrapped cell's next line to its row", () => {
    const out = md([box("Name", 100), box("Notes", 100, { x: 250 }), box("Ada", 113), box("Wrote the first", 113, { x: 250 }), box("program", 126, { x: 250 }), box("Alan", 139), box("Codes", 139, { x: 250 })]);
    expect(out).toBe("| Name | Notes |\n| --- | --- |\n| Ada | Wrote the first program |\n| Alan | Codes |\n");
  });

  it("escapes pipes inside table cells", () => {
    const out = md([box("a|b", 100), box("c", 100, { x: 250 }), box("d", 113), box("e", 113, { x: 250 })]);
    expect(out).toContain("| a\\|b | c |");
  });

  it("makes links from link areas", () => {
    const boxes = [box("See the", 100), box("docs", 100, { x: 112 }), box("for more.", 100, { x: 140 })];
    const linked = attachLinks(boxes, [{ url: "https://example.com/docs", x: 110, y: 99, width: 26, height: 13 }]);
    expect(pdfToMarkdown([page(linked)])).toBe("See the [docs](https://example.com/docs) for more.\n");
  });

  it("wraps link addresses with spaces or brackets", () => {
    const [linked] = attachLinks([box("Wiki", 100)], [{ url: "https://en.wikipedia.org/wiki/Foo_(bar)", x: 70, y: 98, width: 40, height: 15 }]);
    expect(pdfToMarkdown([page([linked])])).toBe("[Wiki](<https://en.wikipedia.org/wiki/Foo_(bar)>)\n");
  });

  it("puts monospaced lines in a code block, keeping indents", () => {
    const w = 11 * 0.5;
    const out = md([...lines(["Run this:"], 80), box("if (ok) {", 110, { mono: true }), box("go();", 123, { mono: true, x: 72 + 2 * w }), box("}", 136, { mono: true })]);
    expect(out).toBe("Run this:\n\n```\nif (ok) {\n  go();\n}\n```\n");
  });

  it("marks inline monospaced words as code", () => {
    expect(md([box("Call", 100), box("save()", 100, { x: 98, mono: true }), box("now.", 100, { x: 134 })])).toBe("Call `save()` now.\n");
  });

  it("drops page numbers and running headers", () => {
    const pageOf = (n: number) => [box("ACME Corp — Confidential", 20), ...lines([`Content of page ${n}.`], 100), box(String(n), 760)];
    expect(md(pageOf(1), pageOf(2), pageOf(3))).toBe("Content of page 1.\n\nContent of page 2.\n\nContent of page 3.\n");
  });

  it("keeps text near the edges that isn't repeated", () => {
    expect(md([box("A note at the very top.", 20), ...lines(["Body."], 100)])).toBe("A note at the very top.\n\nBody.\n");
  });

  it("mends words split across lines with a hyphen", () => {
    expect(md(lines(["The infor-", "mation is here, well-", "Known terms stay."], 100))).toBe("The information is here, well- Known terms stay.\n");
  });

  it("escapes characters Markdown would read as formatting", () => {
    expect(md(lines(["# not a heading, a_b *c* [d] <e>"], 100))).toBe("\\# not a heading, a\\_b \\*c\\* \\[d\\] \\<e\\>\n");
  });

  it("keeps two columns apart when the PDF stores them one after the other", () => {
    const left = lines(["Left column line one", "left column line two."], 100);
    const right = lines(["Right column line one", "right column line two."], 100).map((b) => ({ ...b, x: 320 }));
    expect(md([...left, ...right])).toBe("Left column line one left column line two.\n\nRight column line one right column line two.\n");
  });

  it("links just the linked words of a longer piece", () => {
    const [b] = [box("Questions go to the help desk.", 100)];
    // "help desk" is characters 20–29, at 5.5 pt each.
    const linked = attachLinks([b], [{ url: "https://example.com/help", x: 72 + 20 * 5.5, y: 99, width: 9 * 5.5, height: 13 }]);
    expect(pdfToMarkdown([page(linked)])).toBe("Questions go to the [help desk](https://example.com/help).\n");
  });

  it("rounds a link that starts mid-word out to the whole word", () => {
    const linked = attachLinks([box("Read the handbook today", 100)], [{ url: "https://h.example", x: 72 + 11 * 5.5, y: 99, width: 4 * 5.5, height: 13 }]);
    expect(pdfToMarkdown([page(linked)])).toBe("Read the [handbook](https://h.example) today\n");
  });

  it("reads Word's symbol-font bullets as a list", () => {
    expect(md([box("\uF0B7 First", 100), box("\uF0B7 Second", 113)])).toBe("- First\n- Second\n");
  });

  it("finds lists whose bullets are pictures from indented, tightly packed lines", () => {
    const body = "Body text runs the full width of the column, line after line after line.";
    const out = md([
      box(body, 100),
      box("Set up your laptop", 126, { x: 100 }),
      box("Join the chat", 139, { x: 100 }),
      box("General channel", 152, { x: 130 }),
      box("Read the style guide, which is long enough that it wraps onto", 165, { x: 100 }),
      box("a second line.", 178, { x: 100 }),
      box(body, 210),
    ]);
    expect(out).toBe(`${body}\n\n- Set up your laptop\n- Join the chat\n    - General channel\n- Read the style guide, which is long enough that it wraps onto a second line.\n\n${body}\n`);
  });

  it("keeps an indented quote as a paragraph", () => {
    const quote = "An indented quotation that runs on for a good while, filling its lines.";
    const body = "Body text runs the full width of the column, line after line after line, longer still.";
    expect(md([box(body, 100), ...lines([quote, quote, quote], 126, { x: 100 })])).toBe(`${body}\n\n${quote} ${quote} ${quote}\n`);
  });

  it("ends a paragraph at a line that stops well short of the column's edge", () => {
    const long = "This line is long and reaches all the way to the right edge of the column.";
    expect(md(lines([long, "Short end.", long], 100))).toBe(`${long} Short end.\n\n${long}\n`);
  });

  it("carries a paragraph on from the bottom of one column to the top of the next", () => {
    const long = "This line is long and reaches all the way to the right edge of the";
    const out = md([box(long, 700), box("column and carries on", 100, { x: 320 }), box("to the end.", 113, { x: 320 })]);
    expect(out).toBe(`${long} column and carries on to the end.\n`);
  });

  it("carries a paragraph on to the next page", () => {
    const long = "This line is long and reaches all the way to the right edge of the";
    expect(md([box(long, 700)], [box("page and ends here.", 72)])).toBe(`${long} page and ends here.\n`);
  });

  it("starts afresh on the next page after a finished sentence", () => {
    const long = "This line is long and reaches all the way to the right edge, and ends.";
    expect(md([box(long, 700)], [box("A new paragraph.", 72)])).toBe(`${long}\n\nA new paragraph.\n`);
  });

  it("doesn't mistake justified lines with wide gaps for a table", () => {
    const spaced = (y: number, words: string[], step: number) => words.map((w, k) => box(w, y, { x: 72 + k * step }));
    // As pdf.js reports them: one line split at its widened gaps, inside an ordinary paragraph.
    const out = md([box("A paragraph set justified", 87, { width: 267.5 }), ...spaced(100, ["Justified", "text", "spreads", "its", "words"], 60), box("across the line and ends.", 113)]);
    expect(out).toBe("A paragraph set justified Justified text spreads its words across the line and ends.\n");
  });

  it("gives nothing for pages without text", () => {
    expect(md([], [box("   ", 100)])).toBe("");
  });
});

describe("toLines", () => {
  it("groups pieces at the same height into one line with spaces where they sit apart", () => {
    const [line] = toLines([box("Hello", 100), box("world", 100, { x: 110 }), box("!", 100, { x: 137.5 })]);
    expect(line.text).toBe("Hello world!");
  });

  it("starts a new line when the text moves down or back to the left", () => {
    expect(toLines([box("One", 100), box("Two", 113), box("Three", 113, { x: 30 })]).map((l) => l.text)).toEqual(["One", "Two", "Three"]);
  });
});
