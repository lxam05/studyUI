// Turns every Obsidian module folder into static data the app reads.
// Usage: node scripts/build-module.mjs            (all modules)
//        node scripts/build-module.mjs infosec    (just one)
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

const VAULT = process.env.VAULT ?? "/Users/liam/Downloads/UCD/obsidian";

// One entry per module. Lecturer and assessment are read from the module's
// overview note when it states them; these values fill any gaps.
const MODULES = [
  { slug: "infosec", folder: "COMP30940 Information Security", title: "Information Security", lecturer: "Félix Balado", assessment: "Two assignments 30% · final exam 70%" },
  { slug: "ai", folder: "COMP30030 Intro to AI", title: "Intro to AI" },
  { slug: "datascience", folder: "COMP30760 Data Science in Python", title: "Data Science in Python" },
  { slug: "graphs", folder: "COMP30870 Graph Algorithms", title: "Graph Algorithms" },
  { slug: "compprog", folder: "COMP30970 Competitive Programming", title: "Competitive Programming", assessment: "Weekly Kattis problems 40% · programming exam 60%" },
];

const findFile = (dir, name) => {
  if (!fs.existsSync(dir)) return null;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { const r = findFile(p, name); if (r) return r; }
    else if (e.name === name) return p;
  }
  return null;
};

// Every .md under a folder, skipping the module's own overview note.
const mdFiles = (dir, skip) => {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...mdFiles(p, skip));
    else if (e.name.endsWith(".md") && e.name !== skip) out.push(p);
  }
  return out;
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

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pad = (n) => String(n).padStart(2, "0");

/** Works out id, kind, number and labels from a note's file name. */
function describe(name, sub) {
  // "IS L03 - Title", "GA W01a - Title", "GA T8 - Title"
  let m = name.match(/^[A-Z]{2} ([LWT])(\d+)([a-z]?) - (.+)$/);
  if (m) {
    const [, letter, num, suffix, title] = m;
    const n = Number(num);
    if (letter === "T") return { kind: "exam", id: `t${n}`, number: n, title, short: `T${n}`, label: `Tutorial ${n}` };
    const code = `${letter}${pad(n)}${suffix}`;
    return { kind: "lecture", id: code.toLowerCase(), number: n, title, short: code, label: `${letter === "W" ? "Week" : "Lecture"} ${pad(n)}${suffix}` };
  }
  // "DS Lab 03"
  m = name.match(/^[A-Z]{2} Lab (\d+)$/);
  if (m) return { kind: "exam", id: `lab${m[1]}`, number: Number(m[1]), title: `Lab ${Number(m[1])}`, short: `Lab${Number(m[1])}`, label: `Lab ${Number(m[1])}` };
  // Anything else is practice: sample exams, quizzes, mocks, worked answers.
  const title = name.replace(/^[A-Z]{2} /, "");
  const short =
    /sample exam/i.test(title) ? "Exam"
    : /assignment/i.test(title) ? "Brief"
    : /^mock ([a-z])$/i.test(title) ? `Mock${title.slice(-1).toUpperCase()}`
    : /original mock/i.test(title) ? "Mock0"
    : /worked answers/i.test(title) ? "Answers"
    : title.split(/\s+/).map((w) => (/\d/.test(w) ? w : w[0].toUpperCase())).join("");
  const label = sub.includes("Mocks") ? "Quiz 2 mock" : /quiz/i.test(title) ? "Quiz" : /exam/i.test(title) ? "Sample exam" : "Practice";
  return { kind: "exam", id: slugify(title), number: 0, title, short, label };
}

async function build(cfg) {
  const notesDir = path.join(VAULT, "Modules", cfg.folder);
  const attachDir = path.join(VAULT, "Attachments", cfg.folder);
  const OUT = path.resolve("public/modules", cfg.slug);
  const code = cfg.folder.split(" ")[0];

  fs.rmSync(OUT, { recursive: true, force: true });
  for (const d of ["pdfs", "pages", "notes", "figures"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });

  const figDir = path.join(attachDir, "Figures");
  if (fs.existsSync(figDir))
    for (const f of fs.readdirSync(figDir)) fs.copyFileSync(path.join(figDir, f), path.join(OUT, "figures", f));

  // Lecturer and assessment from the overview note, e.g. "Lecturer: X. Assessment: Y."
  const overview = fs.readFileSync(path.join(notesDir, cfg.folder + ".md"), "utf8");
  const { data: ovData, content: ovText } = matter(overview);
  const lecturer = cfg.lecturer ?? ovText.match(/(?:Lecturer|Module coordinator): (.+?)\. (?:Assessment|The |See)/)?.[1]?.trim() ?? "";
  const assessment = cfg.assessment ?? ovText.match(/Assessment: ([^\n]+?)\. See/)?.[1]?.replace(/\*\*/g, "").trim() ?? "";

  const files = mdFiles(notesDir, cfg.folder + ".md");
  const parsed = files.map((file) => {
    const name = path.basename(file, ".md");
    const sub = path.relative(notesDir, path.dirname(file));
    const { data, content } = matter(fs.readFileSync(file, "utf8"));
    return { file, name, sub, data, content, ...describe(name, sub) };
  });

  // Ids must be unique within a module (GA has two W07 notes).
  const used = new Set();
  for (const p of parsed) {
    let id = p.id, k = 1;
    while (used.has(id)) id = `${p.id}-${++k}`;
    if (id !== p.id) { p.id = id; p.short = `${p.short}+`; p.label = `${p.label} · extra`; }
    used.add(id);
  }

  const lectureByName = new Map(parsed.filter((p) => p.kind === "lecture").map((p) => [p.name, p.id]));
  const lectureByCode = new Map(parsed.filter((p) => p.kind === "lecture").map((p) => [p.short.toUpperCase(), p.id]));

  const items = [];
  for (const p of parsed) {
    let pageCount = 0;
    const isPdf = typeof p.data.source === "string" && p.data.source.toLowerCase().endsWith(".pdf");
    const src = isPdf ? findFile(attachDir, p.data.source) : null;
    if (src) {
      fs.copyFileSync(src, path.join(OUT, "pdfs", p.data.source));
      const pages = await pageTexts(src);
      pageCount = pages.length;
      fs.writeFileSync(path.join(OUT, "pages", p.id + ".json"), JSON.stringify(pages));
    }
    fs.writeFileSync(path.join(OUT, "notes", p.id + ".md"), p.content.trim() + "\n");

    let covers = [];
    if (p.kind === "exam") {
      covers = [...p.content.matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)].map((x) => lectureByName.get(x[1].trim())).filter(Boolean);
      // Frontmatter like "covers: L00-L14"
      const range = typeof p.data.covers === "string" && p.data.covers.match(/^L(\d+)-L(\d+)$/);
      if (range) for (let n = Number(range[1]); n <= Number(range[2]); n++) { const id = lectureByCode.get(`L${pad(n)}`); if (id) covers.push(id); }
      covers = [...new Set(covers)];
    }
    const objectives = (p.content.match(/## Learning intentions[^\n]*\n([\s\S]*?)\n## /)?.[1] ?? "")
      .split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2));

    items.push({
      id: p.id, kind: p.kind, name: p.name, title: p.title, number: p.number,
      short: p.short, label: p.label,
      pdf: src ? p.data.source : null,
      pageCount,
      tags: (Array.isArray(p.data.tags) ? p.data.tags : []).filter((t) => !["lecture", "problem-set"].includes(t)),
      covers, objectives,
    });
  }

  // Lectures in course order, then practice in course order.
  const order = (i) => [i.kind === "lecture" ? 0 : 1, i.kind === "lecture" ? i.short : /^(T|Lab)/.test(i.short) ? "0" : "1", i.number, i.id];
  items.sort((a, b) => {
    const x = order(a), y = order(b);
    for (let k = 0; k < x.length; k++) if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
    return 0;
  });

  const manifest = { slug: cfg.slug, code, title: cfg.title, term: ovData.trimester ?? "2026/27 Autumn", lecturer, assessment, items };
  fs.writeFileSync(path.join(OUT, "module.json"), JSON.stringify(manifest, null, 2));
  console.log(`${cfg.slug}: ${items.filter((i) => i.kind === "lecture").length} lectures, ${items.filter((i) => i.kind === "exam").length} practice · ${lecturer} · ${assessment}`);
  return manifest;
}

const only = process.argv[2];
for (const cfg of MODULES) if (!only || only === cfg.slug) await build(cfg);
fs.writeFileSync(
  path.resolve("public/modules/index.json"),
  JSON.stringify(MODULES.map((m) => ({ slug: m.slug, code: m.folder.split(" ")[0], title: m.title }))),
);
console.log("done");
