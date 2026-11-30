# Study

A personal revision workspace: lecture slides, Obsidian notes and Claude-made practice on one dotted canvas.

- **Workspace** – every module shares one canvas. Pick a module on the left and the camera glides to it while its lectures and practice drop open; the module you left folds back into its title card. Every lecture, tutorial, quiz and pinned note is a card. Lines show what each quiz or note is about. Each lecture card's bars are its pages: taller = more time spent, blue = where you stopped.
- **Reader** – Slides / Split / Notes. The app tracks the page you're on (dwell ≥3s counts as seen). Select slide text → "Ask Claude about this".
- **Claude** (⌘J) – sees your module, lecture, page and that page's text with every message. It can open a page for you, pin notes, and create quizzes onto the workspace.
- **Quizzes** – probe-style: answer, rate confidence, think out loud, Claude grades and names the misconception, then "Fix my gaps".
- **Highlight to reference** – select text in the slides, notes, a quiz or Claude's own reply and it's attached to your next message, labelled with where it came from.
- **Your rules** – `bridge/CLAUDE.md` holds the rules Claude follows (short answers, answer from the slides). Edit it any time; it applies on the next message.
- **Search** (⌘K) – every slide in the module.

## Claude uses your subscription, not an API key

Claude Code can't run on Vercel, so a tiny bridge runs on your Mac using your Claude Code login. Install it once as a background service (starts at login, no terminal needed, restarts itself):

```bash
npm run claude:install
```

`npm run claude:uninstall` removes it; `npm run claude` runs it by hand instead. Logs: `~/Library/Logs/study-bridge.log`.

The site (local or on Vercel) talks to it at `http://127.0.0.1:4517`. If Claude Code isn't signed in, run `claude` then `/login`. Use Chrome; it may ask to allow the site to reach your local network.

Options: Claude runs on Sonnet by default; `STUDY_MODEL=opus npm run claude` picks another model; `STUDY_ORIGINS=https://your.domain npm run claude` to allow another site URL.

## Content

`npm run module` rebuilds every module in `public/modules` from the Obsidian vault (`VAULT=/path/to/vault`); `npm run module -- graphs` rebuilds just one. The module list lives at the top of `scripts/build-module.mjs`. Upload extra PDFs from the sidebar; they stay in this browser.

Past Claude chats are kept per module under the clock icon in the Claude panel. Progress, quizzes, notes and chats are stored in your browser (localStorage), so they're per device.

## Develop

```bash
npm i
npm run dev      # http://localhost:3000
npm run claude   # in a second terminal
```

Privacy: set `SITE_PASSWORD` on Vercel to lock the deployed site, then open `/?key=<password>` once per browser.
