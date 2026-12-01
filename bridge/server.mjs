// Study bridge: a small local server that lets the Study site talk to Claude
// through your own Claude Code login (Pro/Max subscription). No API key.
//
//   npm run claude          # starts on http://localhost:4517
//
// The site sends what you're looking at (lecture, page, page text) with each
// message. Claude answers and can act on the site through the study tools below.

import http from "node:http";
import os from "node:os";
import fs from "node:fs";
import path from "node:path";
import { query, tool, createSdkMcpServer } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

const PORT = Number(process.env.STUDY_BRIDGE_PORT ?? 4517);
const MODEL = process.env.STUDY_MODEL || "sonnet"; // set STUDY_MODEL=opus (or another) to override
const ORIGINS = (process.env.STUDY_ORIGINS ??
  "http://localhost:3000,http://127.0.0.1:3000,https://study-ui-alpha.vercel.app,https://study-ui-liam-7561.vercel.app")
  .split(",").map((s) => s.trim()).filter(Boolean);
const allowOrigin = (o) => !!o && ORIGINS.includes(o);

// Sessions live in their own folder so they don't mix with your coding projects.
const CWD = path.join(os.homedir(), ".study-bridge");
fs.mkdirSync(CWD, { recursive: true });

// Your rules for Claude, read fresh on every request so edits apply immediately.
const RULES_FILE = path.join(path.dirname(new URL(import.meta.url).pathname), "CLAUDE.md");
function rules() {
  try {
    const text = fs.readFileSync(RULES_FILE, "utf8").trim();
    return text ? `\n\n<student_rules>\nThe student's own rules. Follow them over the guidance above when they conflict.\n${text}\n</student_rules>` : "";
  } catch {
    return "";
  }
}

// Slide text is read from this repo's public/ folder first. Fetching it from the
// site fails on deployments behind Vercel login: the bridge has no cookie, so it
// gets redirected to an HTML login page instead of the JSON.
const PUBLIC_DIR = path.join(path.dirname(new URL(import.meta.url).pathname), "..", "public");
const pageCache = new Map();
async function lecturePages(origin, slug, id) {
  if (!/^[\w-]+$/.test(slug) || !/^[\w-]+$/.test(id)) throw new Error(`Bad lecture id ${slug}/${id}`);
  const key = `${slug}|${id}`;
  if (!pageCache.has(key)) {
    const file = path.join(PUBLIC_DIR, "modules", slug, "pages", `${id}.json`);
    let pages;
    if (fs.existsSync(file)) {
      pages = JSON.parse(fs.readFileSync(file, "utf8"));
    } else {
      const r = await fetch(`${origin}/modules/${slug}/pages/${id}.json`, { redirect: "manual" });
      const type = r.headers.get("content-type") ?? "";
      if (!r.ok || !type.includes("json")) {
        throw new Error(`No slide text for ${id}: ${origin} answered ${r.status} ${type || "(no type)"}${r.status >= 300 && r.status < 400 ? " (redirect, probably a login page)" : ""}`);
      }
      pages = await r.json();
    }
    pageCache.set(key, pages);
  }
  return pageCache.get(key);
}

const SYSTEM = `You are the study partner inside "Study", a personal revision workspace for a university student.
The student studies one lecture PDF at a time, reads the lecture notes, then practises with questions.
Every message arrives with a <view> block saying exactly what is on their screen: the module, the lecture, the PDF page they are on, and that page's text. Treat it as what "this", "here" and "this slide" refer to. Never ask them which page they're on.

How to help:
- If the message includes text the student highlighted, that exact text is what "this" refers to. Answer about it specifically.
- Be brief and concrete. Plain sentences, short paragraphs, markdown and LaTeX ($...$) welcome. No preamble.
- Teach one reasoning step at a time. Start from what they already hold, add one step, and end an explanation with a single short check question when it helps.
- When another page explains something better, call open_page to take them there and say why in one line.
- Verify page numbers with read_pages or search_module before citing them. Never invent a page.
- When they ask for questions, a test, or practice, call create_quiz. Questions should probe understanding, not recall of wording: mix "mcq" (4 options, plausible distractors built from real misconceptions) and "short" (explain, compute, compare). Each question names the lecture and page it tests. 5-8 questions unless asked otherwise. Then tell them in one line what it covers; it appears as a card on their workspace.
- Write all maths as real notation in LaTeX between dollar signs, e.g. $P'_{v_i}[w, v_i]$, $\\sum_{i=1}^{n} x_i$, $a \\oplus b$. Never leave raw LaTeX, underscores or braces outside $...$: the screen renders $...$ as proper maths and shows anything else as ugly code. This applies everywhere, including quiz prompts, options and model answers. Where words read more easily than symbols, use words.
- When the student got a quiz question wrong or asks what they missed, explain it in plain everyday words anyone could follow: short sentences, no jargon (or define any term in a few words the first time), an everyday example where it helps, and a kind, encouraging tone. Use headings or a short list (what you got right, the gap, the fix) rather than one block of text.
- When an explanation is worth keeping, call create_note so it lands on the workspace next to the lecture.
- Assignments are graded individual work: if they paste what looks like an assignment question, explain the concepts but don't produce the answer.`;

function buildTools(ctx, emit) {
  const lectureIds = new Set(ctx.module?.items?.map((i) => i.id) ?? []);
  const checkId = (id) => {
    if (!lectureIds.has(id)) throw new Error(`Unknown lecture id "${id}". Known: ${[...lectureIds].join(", ")}`);
  };
  const ok = (text) => ({ content: [{ type: "text", text }] });

  return createSdkMcpServer({
    name: "study",
    version: "1.0.0",
    tools: [
      tool("open_page", "Navigate the student's screen to a lecture (or tutorial) PDF page.", {
        lectureId: z.string().describe("e.g. l03"),
        page: z.number().int().min(1),
        reason: z.string().describe("One short line shown to the student"),
      }, async (a) => {
        checkId(a.lectureId);
        emit({ type: "action", action: { kind: "open_page", ...a } });
        return ok(`Opened ${a.lectureId} p.${a.page}.`);
      }),

      tool("read_pages", "Read the extracted slide text of a lecture's PDF pages (at most 10 per call).", {
        lectureId: z.string(),
        from: z.number().int().min(1),
        to: z.number().int().min(1),
      }, async (a) => {
        checkId(a.lectureId);
        const pages = await lecturePages(ctx.origin, ctx.module.slug, a.lectureId);
        const to = Math.min(a.to, pages.length, a.from + 9); // at most 10 slides per call
        const out = [];
        for (let p = a.from; p <= to; p++) out.push(`--- ${a.lectureId} p.${p} ---\n${pages[p - 1]}`);
        return ok(out.join("\n\n") || "No pages in that range.");
      }),

      tool("search_module", "Keyword search across every lecture's slides. Returns lecture, page and a snippet.", {
        query: z.string(),
      }, async (a) => {
        const terms = a.query.toLowerCase().split(/\s+/).filter((t) => t.length > 2);
        const hits = [];
        for (const it of ctx.module.items) {
          if (!it.pageCount) continue;
          let pages;
          try { pages = await lecturePages(ctx.origin, ctx.module.slug, it.id); } catch { continue; }
          pages.forEach((t, i) => {
            const low = t.toLowerCase();
            const score = terms.reduce((s, term) => s + (low.includes(term) ? 1 : 0), 0);
            if (score) hits.push({ score, id: it.id, page: i + 1, snip: t.replace(/\s+/g, " ").slice(0, 140) });
          });
        }
        hits.sort((x, y) => y.score - x.score);
        return ok(hits.slice(0, 12).map((h) => `${h.id} p.${h.page}: ${h.snip}`).join("\n") || "No matches.");
      }),

      tool("create_quiz", "Create a probe-style quiz card on the student's workspace.", {
        title: z.string(),
        summary: z.string().describe("One sentence: what this tests"),
        questions: z.array(z.object({
          kind: z.enum(["mcq", "short"]),
          prompt: z.string().describe("Markdown. All maths in LaTeX between $...$, e.g. $P'_{v_i}[w, v_i]$"),
          options: z.array(z.string()).optional().describe("mcq only: exactly 4. Maths in $...$"),
          answerIndex: z.number().int().optional().describe("mcq only: 0-based"),
          modelAnswer: z.string().describe("Complete model answer / why the right option is right"),
          lectureId: z.string(),
          page: z.number().int().min(1).optional(),
        })).min(1).max(15),
      }, async (a) => {
        for (const q of a.questions) checkId(q.lectureId);
        const id = "q" + Date.now().toString(36);
        emit({ type: "action", action: { kind: "create_quiz", id, ...a } });
        return ok(`Quiz ${id} created with ${a.questions.length} questions. It is on the workspace.`);
      }),

      tool("create_note", "Pin a short explanation card to the workspace, linked to a lecture page.", {
        title: z.string(),
        markdown: z.string(),
        lectureId: z.string(),
        page: z.number().int().min(1).optional(),
      }, async (a) => {
        checkId(a.lectureId);
        const id = "n" + Date.now().toString(36);
        emit({ type: "action", action: { kind: "create_note", id, ...a } });
        return ok(`Note ${id} pinned.`);
      }),
    ],
  });
}

// Only the study tools. Without this, Claude also loads every claude.ai connector
// on the account (Apollo, Gmail, Drive...): hundreds of tool descriptions sent
// with each message, re-cached whenever a connector reconnects. One short chat
// used up 40% of the 5-hour plan limit that way.
const NO_ACCOUNT_TOOLS = {
  strictMcpConfig: true,
  env: { ...process.env, ENABLE_CLAUDEAI_MCP_SERVERS: "false" },
};

const TOOL_NAMES = ["open_page", "read_pages", "search_module", "create_quiz", "create_note"].map((n) => `mcp__study__${n}`);

function viewBlock(ctx) {
  const v = ctx.view ?? {};
  const repeat = ctx.repeat ?? {};
  let s = `<view>\nModule: ${ctx.module?.code} ${ctx.module?.title}`;
  // The contents list only needs to go out once per chat; it's already in the history.
  if (!repeat.contents) {
    const items = (ctx.module?.items ?? []).map((i) => `${i.id}: ${i.kind === "exam" ? "Tutorial" : "Lecture"} ${i.number} - ${i.title} (${i.pageCount || "no"} pages)`).join("\n");
    s += `\nContents:\n${items}`;
  }
  s += `\nScreen: ${v.screen ?? "workspace"}`;
  if (v.lectureId) s += `\nOpen: ${v.lectureId} - ${v.lectureTitle}, ${v.mode === "notes" ? "reading the notes" : `PDF page ${v.page} of ${v.pageCount}`}`;
  if (repeat.view) s += `\n(Same screen as the student's previous message; its page text is above in this chat.)`;
  if (v.pageText) s += `\n<current_page>\n${v.pageText}\n</current_page>`;
  if (v.notesExcerpt) s += `\n<lecture_notes>\n${v.notesExcerpt}\n</lecture_notes>`;
  if (v.quiz) s += `\n<quiz>\n${v.quiz}\n</quiz>`;
  return s + "\n</view>";
}

async function chat(req, res, body) {
  res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache" });
  const emit = (o) => res.write(JSON.stringify(o) + "\n");
  const abort = new AbortController();
  res.on("close", () => abort.abort());
  try {
    const q = query({
      prompt: `${viewBlock(body.context)}\n\n${body.message}`,
      options: {
        model: MODEL,
        cwd: CWD,
        systemPrompt: SYSTEM + rules(),
        settingSources: [],
        tools: [],
        ...NO_ACCOUNT_TOOLS,
        mcpServers: { study: buildTools(body.context, emit) },
        allowedTools: TOOL_NAMES,
        permissionMode: "dontAsk",
        includePartialMessages: true,
        maxTurns: 12,
        resume: body.sessionId || undefined,
        abortController: abort,
      },
    });
    for await (const m of q) {
      if (m.type === "stream_event" && m.event.type === "content_block_delta" && m.event.delta.type === "text_delta") {
        emit({ type: "text", delta: m.event.delta.text });
      } else if (m.type === "stream_event" && m.event.type === "content_block_start" && m.event.content_block.type === "tool_use") {
        emit({ type: "tool", name: m.event.content_block.name.replace("mcp__study__", "") });
      } else if (m.type === "assistant") {
        emit({ type: "turn" });
      } else if (m.type === "result") {
        emit({ type: "done", sessionId: m.session_id, error: m.is_error ? (m.errors?.join("; ") || m.result) : undefined });
      }
    }
  } catch (e) {
    if (!abort.signal.aborted) emit({ type: "error", message: String(e?.message ?? e) });
  }
  res.end();
}

const GRADE_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["correct", "partial", "incorrect"] },
    summary: { type: "string", description: "One short, plain sentence saying how it went overall. Kind, not harsh." },
    gotRight: { type: "string", description: "What the student got right, in 1-2 plain sentences. Empty if nothing." },
    gap: { type: "string", description: "Where they went wrong or what's missing, in 1-3 plain sentences. Empty if fully correct." },
    fix: { type: "string", description: "The idea that fixes it, explained simply, in 1-3 sentences. An everyday example or comparison if it helps. Empty if fully correct." },
    misconception: { type: "string", description: "The mix-up behind the mistake, in one plain line. Empty if none." },
  },
  required: ["verdict", "summary", "gotRight", "gap", "fix", "misconception"],
};

const GRADE_STYLE = `How to write the feedback (this matters most):
- Talk to the student like a friendly tutor explaining to someone who is new to the topic. Anyone should understand it on the first read.
- Short, everyday sentences. No jargon: if you must use a technical term, explain it in a few plain words right there.
- Be kind. A wrong answer is a normal step in learning; never make the student feel bad.
- Write maths as LaTeX between dollar signs, e.g. $P'_{v_i}[w, v_i]$. Never leave raw LaTeX, underscores or braces outside $...$.
- Keep each field short. Don't repeat the same point across fields.`;

async function grade(req, res, body) {
  const prompt = `Grade this answer against the model answer. Judge understanding, not wording. Use the student's thinking and confidence to find the exact gap (a confident wrong answer is a misconception worth naming).

Question: ${body.prompt}
Model answer: ${body.modelAnswer}
Student answer: ${body.answer || "(blank)"}
Student's thinking: ${body.thinking || "(none)"}
Confidence: ${body.confidence ?? "not given"}

${GRADE_STYLE}`;
  try {
    let out = null;
    for await (const m of query({
      prompt,
      options: {
        model: MODEL, cwd: CWD, settingSources: [], tools: [], ...NO_ACCOUNT_TOOLS, maxTurns: 3, persistSession: false,
        systemPrompt: "You grade university Information Security answers fairly, judging against the lecture slides, and explain the result in simple, friendly language anyone could understand." + rules(),
        outputFormat: { type: "json_schema", schema: GRADE_SCHEMA },
      },
    })) {
      if (m.type === "result") out = m.structured_output ?? (m.result ? JSON.parse(m.result) : null);
    }
    send(res, 200, out ?? { error: "No grade returned" });
  } catch (e) {
    send(res, 500, { error: String(e?.message ?? e) });
  }
}

// Blurting: the student writes everything they know about a topic from memory,
// and Claude finds the gaps against the slides, explained in the student's own words.
const BLURT_SCHEMA = {
  type: "object",
  properties: {
    solid: {
      type: "array",
      description: "2-4 things they clearly know, each restated briefly in their own words",
      items: { type: "string" },
    },
    gaps: {
      type: "array",
      description: "The most important things missing or wrong, most important first, at most 6",
      items: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["missing", "mixed_up", "vague"] },
          yourWords: { type: "string", description: "The exact phrase from their blurt this builds on, copied word for word. Empty if the topic is missing entirely." },
          gap: { type: "string", description: "One or two sentences, in the student's own vocabulary and tone, saying what's missing or off" },
          fix: { type: "string", description: "The missing piece, explained the way the student would say it. Introduce at most one slide term, glossed in their words." },
          lectureId: { type: "string", description: "Lecture id where this is covered, or empty" },
          page: { type: "number", description: "Slide page where this is covered, or 0" },
        },
        required: ["kind", "yourWords", "gap", "fix", "lectureId", "page"],
      },
    },
    next: { type: "string", description: "The one thing to go and revise next, in a single sentence in their words" },
  },
  required: ["solid", "gaps", "next"],
};

async function blurt(req, res, body) {
  const slug = String(body.slug ?? "");
  const ids = Array.isArray(body.lectureIds) ? body.lectureIds.slice(0, 4) : [];
  let slides = "";
  for (const id of ids) {
    try {
      const pages = await lecturePages(body.origin ?? "", slug, id);
      slides += `\n<lecture id="${id}">\n${pages.map((t, i) => `[p.${i + 1}] ${t}`).join("\n")}\n</lecture>`;
    } catch (e) {
      console.log(`blurt: ${e.message}`);
    }
  }
  const prompt = `The student "blurted": they wrote down everything they can remember about a topic, from memory, without notes.
Compare it with the lecture slides and find the gaps in their knowledge.

Topic: ${body.topic || "(see the slides below)"}
${slides ? `\nThe slides for this topic:${slides.slice(0, 60000)}` : ""}

<blurt>
${body.text}
</blurt>

How to write the feedback (this matters most):
- Write in the student's own language. Reuse their words, phrases, metaphors and level of formality. If they say "the thing that checks the password", you say "the thing that checks the password", not the textbook term.
- Build each gap on something they actually wrote: quote their exact phrase in yourWords, then say what's missing from it or what's off, as a continuation of their own sentence.
- Only bring in a slide term when they'll need it for the exam, and then explain it in their words first.
- Short, plain sentences. No jargon they didn't use, no padding, no praise beyond the "solid" list.
- Judge against the slides: what the slides treat as important and they left out is a gap; extra correct detail beyond the slides is fine.`;
  try {
    let out = null;
    for await (const m of query({
      prompt,
      options: {
        model: MODEL, cwd: CWD, settingSources: [], tools: [], ...NO_ACCOUNT_TOOLS, maxTurns: 3, persistSession: false,
        systemPrompt: "You help a university student find gaps in what they remember, using their own words so the feedback is instantly clear to them." + rules(),
        outputFormat: { type: "json_schema", schema: BLURT_SCHEMA },
      },
    })) {
      if (m.type === "result") out = m.structured_output ?? (m.result ? JSON.parse(m.result) : null);
    }
    send(res, 200, out ?? { error: "No feedback returned" });
  } catch (e) {
    send(res, 500, { error: String(e?.message ?? e) });
  }
}

function send(res, status, obj) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(obj));
}

http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin && !allowOrigin(origin)) return send(res, 403, { error: `Origin ${origin} not allowed. Add it to STUDY_ORIGINS.` });
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Private-Network", "true");
  }
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (req.method === "GET" && req.url === "/health") return send(res, 200, { ok: true, model: MODEL ?? "default", version: 1 });
  if (req.method !== "POST") return send(res, 404, { error: "Not found" });
  if (!String(req.headers["content-type"]).includes("application/json")) return send(res, 415, { error: "JSON only" });

  let raw = "";
  for await (const c of req) raw += c;
  let body;
  try { body = JSON.parse(raw); } catch { return send(res, 400, { error: "Bad JSON" }); }
  if (req.url === "/chat") return chat(req, res, body);
  if (req.url === "/grade") return grade(req, res, body);
  if (req.url === "/blurt") return blurt(req, res, body);
  send(res, 404, { error: "Not found" });
}).on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.log(`\n  The bridge is already running on port ${PORT}, so Claude is ready. Nothing to do.`);
    console.log(`  To restart it: kill $(lsof -t -iTCP:${PORT} -sTCP:LISTEN) && npm run claude\n`);
    process.exit(0);
  }
  throw e;
}).listen(PORT, "127.0.0.1", () => {
  console.log(`\n  Study ↔ Claude bridge running on http://localhost:${PORT}`);
  console.log(`  Using your Claude Code login (run \`claude\` then /login if it isn't signed in).`);
  console.log(`  Allowed sites: ${ORIGINS.join(", ")}\n`);
});
