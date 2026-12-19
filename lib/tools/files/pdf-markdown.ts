/**
 * PDF to Markdown. A PDF only knows where each piece of text sits and in what font, so structure is
 * rebuilt from looks: text bigger than the body is a heading, bold or italic runs keep their emphasis,
 * lines starting with a bullet or number are lists, text lined up in columns is a table, monospaced
 * lines are code, and link areas become Markdown links. Page numbers and running headers are dropped.
 */

/** A piece of text on a page as seen: points from the top-left, like pdf-render's TextBox. */
export interface MdBox {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  bold?: boolean;
  italic?: boolean;
  mono?: boolean;
  url?: string;
}

export interface MdLink {
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MdPage {
  width: number;
  height: number;
  boxes: MdBox[];
}

/**
 * The boxes with link areas applied. A piece only partly under a link (the link is a few words of a longer
 * run) is split there, guessing where characters fall from the piece's width and rounding out to whole words.
 */
export function attachLinks(boxes: MdBox[], links: MdLink[]): MdBox[] {
  if (!links.length) return boxes;
  return boxes.flatMap((box) => {
    const cy = box.y + box.height / 2;
    // A couple of points' slack: link areas are often drawn a little tighter than the text.
    const link = links.find((l) => cy >= l.y - 2 && cy <= l.y + l.height + 2 && l.x < box.x + box.width && l.x + l.width > box.x);
    if (!link) return [box];
    const perChar = box.width / Math.max(1, box.str.length);
    let start = Math.max(0, Math.round((link.x - box.x) / perChar));
    let end = Math.min(box.str.length, Math.round((link.x + link.width - box.x) / perChar));
    // Round out only when the link starts or ends inside a word, not when it merely touches the piece's edge.
    while (start > 0 && /\S/.test(box.str[start - 1]) && /\S/.test(box.str[start] ?? "")) start--;
    while (end > 0 && end < box.str.length && /\S/.test(box.str[end - 1]) && /\S/.test(box.str[end]) && !/[.,;:!?)]/.test(box.str[end])) end++;
    while (start < end && /\s/.test(box.str[start])) start++;
    if (start >= end) return [box];
    const piece = (from: number, to: number, url?: string): MdBox[] =>
      from < to ? [{ ...box, str: box.str.slice(from, to), x: box.x + from * perChar, width: (to - from) * perChar, ...(url ? { url } : {}) }] : [];
    return [...piece(0, start), ...piece(start, end, link.url), ...piece(end, box.str.length)];
  });
}

interface Line {
  items: MdBox[];
  page: number;
  x0: number;
  x1: number;
  top: number;
  bottom: number;
  /** The height of most of the line's text, which stands in for its font size. */
  h: number;
  text: string;
}

const round = (n: number) => Math.round(n * 2) / 2;

/** The height most of the text is set in, weighting each piece by its length. */
function dominantHeight(items: MdBox[]): number {
  const weight = new Map<number, number>();
  for (const item of items) weight.set(round(item.height), (weight.get(round(item.height)) ?? 0) + item.str.trim().length);
  return [...weight].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
}

/** Text of pieces on one line, with a space wherever they sit apart. */
function plainText(items: MdBox[]): string {
  let out = "";
  items.forEach((item, i) => {
    if (i && needsSpace(items[i - 1], item, out)) out += " ";
    out += item.str;
  });
  return out.replace(/\s+/g, " ").trim();
}

const needsSpace = (prev: MdBox, next: MdBox, sofar: string) => next.x - (prev.x + prev.width) > Math.min(prev.height, next.height) * 0.12 && !/\s$/.test(sofar) && !/^\s/.test(next.str);

function makeLine(items: MdBox[], page: number): Line {
  return {
    items,
    page,
    x0: Math.min(...items.map((b) => b.x)),
    x1: Math.max(...items.map((b) => b.x + b.width)),
    top: Math.min(...items.map((b) => b.y)),
    bottom: Math.max(...items.map((b) => b.y + b.height)),
    h: dominantHeight(items),
    text: plainText(items),
  };
}

/**
 * Pieces grouped into lines in the order the PDF stores them, which is usually reading order: a piece joins
 * the line before it when it sits at the same height to its right. Keeping stored order (rather than sorting
 * top to bottom) keeps two-column pages from mixing their columns line by line.
 */
export function toLines(boxes: MdBox[], page = 0): Line[] {
  const lines: Line[] = [];
  let current: MdBox[] = [];
  let band = { top: 0, bottom: 0, x1: 0 };
  for (const box of boxes) {
    if (!box.str.trim()) continue;
    const mid = box.y + box.height / 2;
    if (current.length && mid >= band.top && mid <= band.bottom && box.x >= band.x1 - box.height * 0.5) {
      current.push(box);
      band.x1 = Math.max(band.x1, box.x + box.width);
      continue;
    }
    if (current.length) lines.push(makeLine(current, page));
    current = [box];
    band = { top: box.y, bottom: box.y + box.height, x1: box.x + box.width };
  }
  if (current.length) lines.push(makeLine(current, page));
  return lines;
}

/** A line's pieces split where they sit well apart, as table cells do. */
function cells(line: Line): MdBox[][] {
  const out: MdBox[][] = [[line.items[0]]];
  for (let i = 1; i < line.items.length; i++) {
    const [prev, item] = [line.items[i - 1], line.items[i]];
    if (item.x - (prev.x + prev.width) > Math.max(line.h * 0.5, 4)) out.push([item]);
    else out[out.length - 1].push(item);
  }
  return out;
}

const PAGE_NUMBER = /^(page\s*)?[-–]?\s*\d+\s*[-–]?(\s*(of|\/)\s*\d+)?$/i;

/**
 * Lines with page numbers and running headers or footers taken out: those in the top or bottom 8% of a page
 * that are just a page number, or whose text (numbers aside) repeats there on most pages.
 */
export function dropPageFurniture(pages: { lines: Line[]; height: number }[]): Line[][] {
  const edge = (line: Line, height: number) => line.top < height * 0.08 || line.bottom > height * 0.92;
  const key = (line: Line) => line.text.replace(/\d+/g, "#").toLowerCase();
  const seen = new Map<string, number>();
  for (const { lines, height } of pages) {
    for (const k of new Set(lines.filter((l) => edge(l, height)).map(key))) seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  const repeated = (line: Line) => pages.length >= 3 && (seen.get(key(line)) ?? 0) >= pages.length / 2;
  return pages.map(({ lines, height }) => lines.filter((l) => !(edge(l, height) && (PAGE_NUMBER.test(l.text) || repeated(l)))));
}

/** Escapes characters Markdown would read as formatting. */
const escape = (text: string) => text.replace(/([\\`*_[\]<>])/g, "\\$1");

/** Escapes what would turn a paragraph's start into a heading, quote, list or rule. */
const escapeStart = (text: string) => text.replace(/^([#>+-]|=+$)/, "\\$1").replace(/^(\d+)([.)])(\s)/, "$1\\$2$3");

const linkTarget = (url: string) => (/[\s()<>]/.test(url) ? `<${url.replace(/[<>]/g, encodeURIComponent)}>` : url);

/** A line's pieces as Markdown, with emphasis, code and links. `plain` drops emphasis, as headings are bold already. */
function inline(items: MdBox[], plain = false): string {
  type Run = { text: string; bold: boolean; italic: boolean; mono: boolean; url?: string };
  const runs: Run[] = [];
  let sofar = "";
  items.forEach((item, i) => {
    const space = i > 0 && needsSpace(items[i - 1], item, sofar) ? " " : "";
    sofar += space + item.str;
    const style = { bold: !plain && !!item.bold, italic: !plain && !!item.italic, mono: !!item.mono, url: item.url };
    const last = runs[runs.length - 1];
    if (last && last.bold === style.bold && last.italic === style.italic && last.mono === style.mono && last.url === style.url) last.text += space + item.str;
    else {
      if (last) last.text += space;
      runs.push({ text: item.str, ...style });
    }
  });
  const allMono = runs.every((r) => r.mono);
  return runs
    .map((run) => {
      const [, lead, core, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(run.text.replace(/\s+/g, " "))!;
      if (!core) return run.text.replace(/\s+/g, " ");
      let md: string;
      if (run.mono && !allMono) {
        const fence = core.includes("`") ? "``" : "`";
        md = `${fence}${fence.length > 1 ? " " : ""}${core}${fence.length > 1 ? " " : ""}${fence}`;
      } else {
        md = escape(core);
        if (run.bold && run.italic) md = `***${md}***`;
        else if (run.bold) md = `**${md}**`;
        else if (run.italic) md = `*${md}*`;
      }
      if (run.url) md = `[${md}](${linkTarget(run.url)})`;
      return lead + md + trail;
    })
    .join("")
    .trim();
}

/** Joins a paragraph's lines, mending words split with a hyphen at a line's end. */
function joinLines(parts: string[]): string {
  return parts.reduce((out, part) => {
    if (!out) return part;
    if (/[A-Za-z]-$/.test(out) && /^[a-z]/.test(part)) return out.slice(0, -1) + part;
    return `${out} ${part}`;
  }, "");
}

/** Bullets, "1." or "1)", "a." or "a)", "A)" and "(i)". Not "A.", which is more often an initial ("A. Smith"). */
const MARK = "[•●▪◦‣∙·○■□➢►–—*\\uF000-\\uF0FF-]|\\d{1,3}[.)]|[a-z][.)]|[A-Z]\\)|\\([a-z0-9]{1,4}\\)";
const BULLET = new RegExp(`^(${MARK})\\s+`);
const BULLET_ONLY = new RegExp(`^(${MARK})$`);

/** The marker a line starts with when it starts a list item (a bullet or number, then text), or null. */
const listMarker = (line: Line) => BULLET.exec(line.text)?.[1] ?? null;

/** The marker as Markdown: numbers keep their number; letters and Roman numerals stay as text after "-"; bullets become "-". */
function markdownMarker(mark: string): { md: string; keep: string } {
  const n = /^(\d{1,3})[.)]$/.exec(mark);
  if (n) return { md: `${n[1]}.`, keep: "" };
  return { md: "-", keep: /\w/.test(mark) ? `${mark} ` : "" };
}

/** The line's pieces without the list marker at its start. */
function withoutMarker(items: MdBox[], mark: string): MdBox[] {
  const [first, ...rest] = items;
  const trimmed = first.str.trimStart();
  if (BULLET_ONLY.test(trimmed.trim())) return rest;
  if (trimmed.startsWith(mark)) {
    const cut = first.str.length - trimmed.length + mark.length;
    const str = first.str.slice(cut).trimStart();
    return str ? [{ ...first, str }, ...rest] : rest;
  }
  return items;
}

interface Table {
  rows: string[][];
}

/**
 * A table starting at `lines[i]`: two or more lines that each split into two or more cells, lined up in
 * columns. A line inside it with the first column empty continues the row above (a cell's text wrapping).
 * Gives the table and the index after it, or null.
 */
function tableAt(lines: Line[], i: number): { table: Table; next: number } | null {
  const first = cells(lines[i]);
  if (first.length < 2) return null;
  const span = (cell: MdBox[]) => [Math.min(...cell.map((b) => b.x)), Math.max(...cell.map((b) => b.x + b.width))] as [number, number];
  const rows: { line: Line; cells: MdBox[][] }[] = [{ line: lines[i], cells: first }];
  let j = i + 1;
  for (; j < lines.length; j++) {
    const [prev, line] = [lines[j - 1], lines[j]];
    if (line.page !== prev.page || line.top - prev.bottom > prev.h * 1.5) break;
    const c = cells(line);
    if (c.length >= 2) rows.push({ line, cells: c });
    else if (c.length === 1 && rows.length && span(c[0])[0] > span(rows[0].cells[0])[1]) rows.push({ line, cells: c });
    else break;
  }
  // Columns: the cells' spans, merged where they overlap across rows.
  let columns: [number, number][] = [];
  for (const row of rows) {
    for (const cell of row.cells) {
      let [a, b] = span(cell);
      const keep: [number, number][] = [];
      for (const [c, d] of columns) {
        if (c <= b && a <= d) [a, b] = [Math.min(a, c), Math.max(b, d)];
        else keep.push([c, d]);
      }
      columns = [...keep, [a, b]];
    }
  }
  columns.sort((p, q) => p[0] - q[0]);
  const full = rows.filter((r) => r.cells.length >= 2).length;
  if (columns.length < 2 || full < 2) return null;

  const out: string[][] = [];
  for (const [r, row] of rows.entries()) {
    const texts: string[][] = columns.map(() => []);
    for (const cell of row.cells) {
      const [a] = span(cell);
      const col = Math.max(0, columns.findIndex(([c, d]) => a >= c - 1 && a <= d + 1));
      // Two cells of one row in the same column: the gaps don't line up, so it's spaced-out text (justified lines), not a table.
      if (row.cells.length >= 2 && texts[col].length) return null;
      // The header row shows bold already; its own bold would only add asterisks.
      texts[col].push(inline(cell, r === 0).replace(/\|/g, "\\|"));
    }
    const joined = texts.map((t) => t.join(" "));
    // A row with its first column empty carries on the row above.
    if (out.length && !joined[0] && row.cells.length < columns.length) out[out.length - 1] = out[out.length - 1].map((t, k) => (joined[k] ? `${t} ${joined[k]}`.trim() : t));
    else out.push(joined);
  }
  if (out.length < 2) return null;
  return { table: { rows: out }, next: j };
}

function tableMarkdown({ rows }: Table): string {
  const width = Math.max(...rows.map((r) => r.length));
  const pad = (r: string[]) => [...r, ...Array(width - r.length).fill("")];
  const line = (r: string[]) => `| ${pad(r).join(" | ")} |`;
  return [line(rows[0]), `| ${Array(width).fill("---").join(" | ")} |`, ...rows.slice(1).map(line)].join("\n");
}

/** Markdown for a whole document. */
export function pdfToMarkdown(pages: MdPage[]): string {
  const lines = dropPageFurniture(pages.map((p, i) => ({ lines: toLines(p.boxes, i), height: p.height }))).flat();
  if (!lines.length) return "";

  // The body's size is the one most text is set in; anything clearly bigger is a heading, biggest first.
  const bodyH = dominantHeight(lines.flatMap((l) => l.items));
  const headingHs = [...new Set(lines.filter((l) => l.h >= bodyH * 1.2 && l.text.length <= 150).map((l) => l.h))].sort((a, b) => b - a);
  const levelOf = (line: Line) => {
    const i = headingHs.indexOf(line.h);
    return i < 0 || line.text.length > 150 ? 0 : Math.min(i + 1, 6);
  };
  // Short bold lines on their own read as headings one level below the smallest sized one.
  const boldLevel = Math.min(headingHs.length + 1, 6);

  // Each page's main left margin: where most of its text starts.
  const lefts = new Map<number, number>();
  for (const p of new Set(lines.map((l) => l.page))) {
    const weight = new Map<number, number>();
    for (const l of lines.filter((l) => l.page === p)) weight.set(Math.round(l.x0), (weight.get(Math.round(l.x0)) ?? 0) + l.text.length);
    lefts.set(p, [...weight].sort((a, b) => b[1] - a[1])[0][0]);
  }
  const indented = (l: Line) => l.x0 > lefts.get(l.page)! + l.h * 1.2;
  // Where a line's column ends: most longer lines starting about where it does reach this far (80th percentile,
  // so a wide title doesn't count). Comparing only with its own column keeps two-column pages working.
  const rights = new Map<Line, number>();
  const rightOf = (line: Line) => {
    if (!rights.has(line)) {
      const ends = lines
        .filter((l) => l.page === line.page && l.text.length >= 30 && l.x0 <= line.x0 + line.h * 2 && l.x1 > line.x0)
        .map((l) => l.x1)
        .sort((a, b) => a - b);
      rights.set(line, ends.length ? ends[Math.floor(ends.length * 0.8)] : line.x1);
    }
    return rights.get(line)!;
  };
  /** Whether a line runs (nearly) to its column's edge, so the text carries on below; a short line ends it. */
  const full = (l: Line) => l.x1 >= rightOf(l) - (rightOf(l) - l.x0) * 0.3;

  const blocks: string[] = [];
  const listIndents: number[] = [];
  let inList = false;
  /** How deep a list item sits, from how far in it starts compared with the list's other items. */
  const depthOf = (line: Line, fresh: boolean) => {
    if (fresh) listIndents.length = 0;
    let depth = listIndents.findIndex((x) => Math.abs(x - line.x0) < line.h * 0.6);
    if (depth < 0) {
      listIndents.push(line.x0);
      listIndents.sort((a, b) => a - b);
      depth = listIndents.indexOf(line.x0);
    }
    return Math.min(depth, 3);
  };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const prev = lines[i - 1];
    const startsBlock = !prev || prev.page !== line.page || line.top - prev.bottom > prev.h * 0.5;

    // Code: every piece in a monospaced font. Indents come back as spaces.
    if (line.items.every((b) => b.mono)) {
      const code: Line[] = [];
      while (i < lines.length && lines[i].items.every((b) => b.mono)) code.push(lines[i++]);
      const left = Math.min(...code.map((l) => l.x0));
      const charW = Math.min(...code.map((l) => (l.x1 - l.x0) / Math.max(1, l.text.length)));
      const body = code.map((l) => " ".repeat(Math.max(0, Math.round((l.x0 - left) / charW))) + plainText(l.items)).join("\n");
      const fence = body.includes("```") ? "~~~" : "```";
      blocks.push(`${fence}\n${body}\n${fence}`);
      inList = false;
      continue;
    }

    const table = tableAt(lines, i);
    if (table) {
      blocks.push(tableMarkdown(table.table));
      i = table.next;
      inList = false;
      continue;
    }

    const level = levelOf(line);
    if (level) {
      const parts = [line];
      while (i + 1 < lines.length && lines[i + 1].h === line.h && lines[i + 1].page === line.page && lines[i + 1].top - lines[i].bottom < line.h * 0.6) parts.push(lines[++i]);
      i++;
      blocks.push(`${"#".repeat(level)} ${escape(joinLines(parts.map((p) => plainText(p.items))))}`);
      inList = false;
      continue;
    }

    const mark = listMarker(line);
    if (mark) {
      const depth = depthOf(line, !inList || startsBlock);
      const parts = [line];
      // Wrapped lines of the item sit to the right of its bullet, close below.
      while (i + 1 < lines.length) {
        const next = lines[i + 1];
        if (next.page !== line.page || next.top - lines[i].bottom > line.h * 0.5 || listMarker(next) || levelOf(next) || next.x0 <= line.x0 + line.h * 0.3) break;
        parts.push(lines[++i]);
      }
      i++;
      const { md, keep } = markdownMarker(mark);
      const text = joinLines([inline(withoutMarker(line.items, mark)), ...parts.slice(1).map((p) => inline(p.items))]);
      blocks.push(`${"    ".repeat(depth)}${md} ${keep}${text}`.trimEnd());
      inList = true;
      continue;
    }

    // A list whose bullets are drawn as pictures, not text: indented items of a line or few, packed with no gap.
    if (indented(line)) {
      const items: Line[][] = [];
      let k = i;
      while (k < lines.length) {
        const l = lines[k];
        if (k > i && (l.page !== lines[k - 1].page || l.top - lines[k - 1].bottom > lines[k - 1].h * 0.5)) break;
        if (!indented(l) || listMarker(l) || levelOf(l) || l.items.every((b) => b.mono) || cells(l).length >= 2) break;
        const item = [l];
        k++;
        // A full line wraps into the next one when it starts at the same place.
        while (k < lines.length && full(item[item.length - 1]) && lines[k].page === l.page && Math.abs(lines[k].x0 - l.x0) < l.h * 0.6 && lines[k].top - item[item.length - 1].bottom <= l.h * 0.5) item.push(lines[k++]);
        items.push(item);
      }
      if (items.length >= 2 && items.every((it) => it.length <= 3)) {
        items.forEach((item, n) => blocks.push(`${"    ".repeat(depthOf(item[0], n === 0 && (!inList || startsBlock)))}- ${joinLines(item.map((l) => inline(l.items)))}`));
        inList = true;
        i = k;
        continue;
      }
    }

    // Paragraph: lines close together, the same size, with no first-line indent starting a new one.
    const parts = [line];
    while (i + 1 < lines.length) {
      const [cur, next] = [lines[i], lines[i + 1]];
      // A full line ending mid-sentence carries on at the top of the next column or page.
      const carriesOn = full(cur) && !/[.!?:]["'”’)]?$/.test(cur.text) && Math.abs(next.h - cur.h) <= cur.h * 0.15 && !listMarker(next) && !levelOf(next) && !tableAt(lines, i + 1);
      if (carriesOn && (next.page === cur.page + 1 || (next.page === cur.page && next.top < cur.top - cur.h && next.x0 > cur.x0 + cur.h))) {
        parts.push(lines[++i]);
        continue;
      }
      if (next.page !== cur.page || next.top - cur.bottom > cur.h * 0.5 || Math.abs(next.h - cur.h) > cur.h * 0.15) break;
      if (listMarker(next) || levelOf(next) || next.items.every((b) => b.mono) || next.x0 - cur.x0 > cur.h || !full(cur) || tableAt(lines, i + 1)) break;
      parts.push(lines[++i]);
    }
    i++;
    const alone = parts.length === 1 && line.items.every((b) => b.bold) && line.text.length <= 80 && !/[.:;,!?]$/.test(line.text);
    if (alone && !(inList && !startsBlock)) {
      blocks.push(`${"#".repeat(boldLevel)} ${escape(line.text)}`);
      inList = false;
      continue;
    }
    const text = escapeStart(joinLines(parts.map((p) => inline(p.items))));
    blocks.push(text);
    inList = false;
  }

  // Items of one list sit on consecutive lines; a new kind of list (bullets after numbers) and everything else get a blank line.
  const kind = (block: string) => /^(\s*)(-|\d+\.) /.exec(block);
  let out = "";
  blocks.forEach((block, k) => {
    const [item, prevItem] = [kind(block), k > 0 ? kind(blocks[k - 1]) : null];
    const sameList = item && prevItem && (item[1].length > 0 || prevItem[1].length > 0 || (item[2] === "-") === (prevItem[2] === "-"));
    out += k === 0 ? block : sameList ? `\n${block}` : `\n\n${block}`;
  });
  return out.trim() + "\n";
}
