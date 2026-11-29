import type { Item } from "./types";

/** Convert Obsidian-flavoured markdown (wikilinks, embeds, callouts) to
 *  CommonMark + a little HTML that react-markdown can render. */
export function obsidianToMarkdown(md: string, slug: string, items: Item[], current?: Item): string {
  const byPdf = new Map(items.filter((i) => i.pdf).map((i) => [i.pdf!, i]));
  const byName = new Map(items.map((i) => [i.name, i]));

  // ![[figure.png|650]]
  md = md.replace(/!\[\[([^\]|]+?\.(?:png|jpe?g|gif|svg|webp))(?:\|(\d+))?\]\]/gi, (_, f) => `![](/modules/${slug}/figures/${encodeURIComponent(f)})`);

  // [[file.pdf#page=N|label]]  /  [[file.pdf]]
  md = md.replace(/\[\[([^\]|#]+?\.pdf)(?:#page=(\d+))?(?:\|([^\]]+))?\]\]/g, (_, file, page, label) => {
    const it = byPdf.get(file);
    const p = page ? Number(page) : 1;
    const text = label ?? (page ? `p.${page}` : file);
    if (!it) return text;
    const same = current && it.id === current.id;
    return `[${text}](study://${it.id}/${p}${same ? "" : "/x"})`;
  });

  // [[IS L02 - Cryptography Basics|alias]]
  md = md.replace(/\[\[([^\]|]+?)(?:\|([^\]]+))?\]\]/g, (_, name, alias) => {
    const it = byName.get(name.trim());
    const text = alias ?? name;
    return it ? `[${text}](study://${it.id}/0/x)` : text;
  });

  // Callouts → <div>/<details> blocks with markdown bodies.
  const lines = md.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^>\s*\[!(\w+)\]([+-]?)\s*(.*)$/);
    if (!m) {
      out.push(lines[i]);
      continue;
    }
    const [, type, fold, title] = m;
    const body: string[] = [];
    while (i + 1 < lines.length && lines[i + 1].startsWith(">")) body.push(lines[++i].replace(/^>\s?/, ""));
    const t = esc(title.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") || type);
    const cls = `callout callout-${type.toLowerCase()}`;
    if (fold) out.push(`<details class="${cls}"${fold === "+" ? " open" : ""}>`, `<summary>${t}</summary>`, "", ...body, "", "</details>", "");
    else out.push(`<div class="${cls}">`, `<div class="callout-title">${t}</div>`, "", ...body, "", "</div>", "");
  }
  return out.join("\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
