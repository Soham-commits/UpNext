# UpNext

Local job search app: Preact + Vite front end, Node server with SQLite, Playwright form filling. Each user runs their own copy; releases ship as `UpNext-local.zip` on GitHub.

## Where things are

- `src/app/` – workspace UI and shared job logic (`domain.js`); `src/` – landing page and styles
- `server/` – API (`api.js`), accounts, job board sources (`sources.js`, `feeds.js`), form filling (`form.js`, `portal-browser.js`)
- `form-helper/` – browser extension that fills application forms
- `tests/` – `*.test.js` unit, `*.e2e.js` browser, `package.local.js` release ZIP, `boards.live.js` real job boards
- `docs/` – hosting and job source notes

## Code map (ripwire)

Query the live code before opening files. Results are computed from the current tree.

- `ripwire .` – overview
- `ripwire . --for='<question or change>'` – where to look
- `ripwire . --defs=X` / `--callers=X` / `--impact=X` – definition, callers, blast radius
- `ripwire . --grep='<text>'` – literal search
- `ripwire . --edit-check=X` – callers broken by a change to X

## Before pushing

- `npm test` and `npm run build` must pass (the pre-push hook enforces this: `git config core.hooksPath .githooks`)
- UI or server changes: also `npm run test:e2e`
- Packaging changes: also `npm run test:package`
