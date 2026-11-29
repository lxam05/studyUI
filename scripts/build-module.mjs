// Turns an Obsidian module folder into static data the app reads.
// Usage: node scripts/build-module.mjs
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const VAULT = process.env.VAULT ?? "/Users/liam/Downloads/UCD/obsidian";
const MODULE = "COMP30940 Information Security";
const SLUG = "infosec";
const OUT = path.resolve("public/modules", SLUG);

const notesDir = path.join(VAULT, "Modules", MODULE);
const attachDir = path.join(VAULT, "Attachments", MODULE);

const findFile = (dir, name) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const r = findFile(p, name); if (r) return r; }
    else if (e.name === name) return p;
  }
  return null;
};

async function pageTexts(pdfPath) {
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await getDocument({ data, useSystemFonts: true }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const tc = await page.getTextContent();
    let text = "";
    for (const it of tc.items) text += it.str + (it.hasEOL ? "\n" : " ");
    pages.push(text.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim());
  }
  return pages;
}

fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ["pdfs", "pages", "notes", "figures"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });

for (const f of fs.readdirSync(path.join(attachDir, "Figures")))
  fs.copyFileSync(path.join(attachDir, "Figures", f), path.join(OUT, "figures", f));

const items = [];
for (const [sub, kind] of [["Lectures", "lecture"], ["Problem Sets", "exam"]]) {
  for (const file of fs.readdirSync(path.join(notesDir, sub)).filter((f) => f.endsWith(".md")).sort()) {
    const raw = fs.readFileSync(path.join(notesDir, sub, file), "utf8");
    const { data, content } = matter(raw);
    const name = file.replace(/\.md$/, "");
    const m = name.match(/^IS ([LT])(\d+) - (.+)$/);
    const id = (m[1] + m[2]).toLowerCase();
    const title = m[3];
    let pageCount = 0;
    const src = data.source ? findFile(attachDir, data.source) : null;
    if (src) {
      fs.copyFileSync(src, path.join(OUT, "pdfs", data.source));
      const pages = await pageTexts(src);
      pageCount = pages.length;
      fs.writeFileSync(path.join(OUT, "pages", id + ".json"), JSON.stringify(pages));
    }
    fs.writeFileSync(path.join(OUT, "notes", id + ".md"), content.trim() + "\n");
    const covers = [...content.matchAll(/\[\[IS L(\d+) - [^\]]+\]\]/g)].map((x) => "l" + x[1]);
    const objectives = (content.match(/## Learning intentions\n([\s\S]*?)\n## /)?.[1] ?? "")
      .split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));
    items.push({
      id, kind, name, title,
      number: Number(m[2]),
      pdf: src ? data.source : null,
      pageCount,
      tags: (data.tags ?? []).filter((t) => !["lecture", "problem-set"].includes(t)),
      covers: kind === "exam" ? [...new Set(covers)] : [],
      objectives,
    });
    console.log(id, title, pageCount, "pages");
  }
}

const manifest = {
  slug: SLUG,
  code: "COMP30940",
  title: "Information Security",
  term: "2026/27 Autumn",
  lecturer: "Félix Balado",
  assessment: "Two assignments 30% · final exam 70%",
  items,
};
fs.writeFileSync(path.join(OUT, "module.json"), JSON.stringify(manifest, null, 2));
fs.writeFileSync(path.resolve("public/modules/index.json"), JSON.stringify([{ slug: SLUG, code: manifest.code, title: manifest.title }]));
console.log("done →", OUT);
