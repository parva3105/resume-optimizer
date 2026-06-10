# Test Report — Resume Optimizer

This report documents the automated test suite added to this repository,
the results of running it, and additional issues found while exercising
the app end-to-end (`npm run dev` / `npm run build`).

## How to run the tests

```bash
npm install
npm test          # vitest run
npm run test:watch
```

## Summary

| Suite | Result |
| --- | --- |
| `src/lib/__tests__/utils.test.ts` | ✅ 4/4 passed |
| `src/lib/__tests__/prompt.test.ts` | ✅ 5/5 passed |
| `src/lib/__tests__/latex.test.ts` | ⚠️ 5/6 passed, **1 skipped** |
| `src/app/api/optimize/__tests__/route.test.ts` | ✅ 5/5 passed |
| `src/app/api/compile/__tests__/route.test.ts` | ✅ 4/4 passed |

**Total: 23 passed, 1 skipped, 0 hard failures** in the unit/route test suite.

The skipped test and two additional issues found via manual end-to-end
checks are detailed below, since they represent the system **not** working
end-to-end in this environment.

---

## 1. Skipped test: `compileLatexToPdf` full PDF compilation

**File:** `src/lib/__tests__/latex.test.ts`
**Test:** `compileLatexToPdf > compiles the sample resume fixture into a PDF buffer`
**Status:** SKIPPED (`it.skipIf(!pdflatexAvailable)`)

**Reason for failure/skip:**
The `compileLatexToPdf` function (`src/lib/latex.ts`) shells out to the
`pdflatex` binary via `execFile`. This binary is **not installed** in this
environment:

```
$ which pdflatex
(not found)
```

Without `pdflatex` (e.g. from a TeX Live or MiKTeX distribution), the
`/api/compile` route cannot function at all — see issue #3 below for the
live reproduction.

**Fixture available:**
- `src/test/fixtures/sample-resume.tex` — a minimal but realistic LaTeX
  resume (with `\documentclass`, custom `\resumeItem`/`\resumeSubItem`
  commands, Experience and Skills sections) that the skipped test would
  compile if `pdflatex` were available.

**To unblock:** install a TeX distribution that provides `pdflatex` (e.g.
`apt-get install texlive-latex-base texlive-latex-extra`) and re-run
`npm test`. The test will automatically un-skip and run once
`pdflatex --version` succeeds.

---

## 2. `npm run build` fails — Google Fonts network dependency

**Command:** `npm run build`
**Status:** FAILS (hard error, non-zero exit)

**Reason for failure:**
`src/app/layout.tsx` uses `next/font/google` to load `Geist` and
`Geist Mono`:

```ts
import { Geist, Geist_Mono } from "next/font/google";
```

At build time, Turbopack tries to fetch the font CSS from
`https://fonts.googleapis.com/...`. This sandbox has no outbound network
access to that host, so the production build fails with:

```
Turbopack build failed with 2 errors:
[next]/internal/font/google/geist_a71539c9.module.css
next/font: error:
Failed to fetch `Geist` from Google Fonts.

[next]/internal/font/google/geist_mono_8d43a2aa.module.css
next/font: error:
Failed to fetch `Geist Mono` from Google Fonts.
```

Note: `npm run dev` tolerates this (it logs a warning and falls back to a
local font), so the app *does* run in dev mode — but `npm run build`
(the production build used for deployment) hard-fails.

**Fixture/workaround available:**
- None checked into the repo. Either (a) provide network access to
  `fonts.googleapis.com` during build, or (b) replace `next/font/google`
  with locally bundled font files via `next/font/local` so the build has
  no external dependency.

---

## 3. `/api/optimize` returns HTTP 500 — missing `OPENAI_API_KEY`

**Command:** `POST /api/optimize` (verified live against `npm run dev`)
**Status:** FAILS with HTTP 500 and an unhandled server error page

**Reason for failure:**
`src/lib/openai.ts` throws at **module load time** if `OPENAI_API_KEY` is
not set:

```ts
if(!process.env.OPENAI_API_KEY){
    throw new Error("Missing OpenAI API Key!")
}
```

Because `src/app/api/optimize/route.ts` imports this module at the top
level, the entire route module fails to load, producing a generic 500
"Missing OpenAI API Key!" Next.js error page (with a full server stack
trace leaked to the client) instead of the route's own
try/catch-based error handling.

There is **no `.env` / `.env.local` / `.env.example` file** in the repo
checked in (it's gitignored), and none was present in this environment, so
this reproduces out of the box on a fresh checkout.

**Fixture available:**
- `src/app/api/optimize/__tests__/route.test.ts` mocks `@/lib/openai`
  entirely, so the route's own logic (400 on missing fields, 502 on empty
  model output, 500 + message on thrown errors, markdown-fence stripping)
  is fully covered and **passes**. The module-load-time crash only
  reproduces when the real `@/lib/openai` module is loaded without a key.

**To unblock:** create a `.env.local` with a valid key:

```
OPENAI_API_KEY=sk-...
```

**Suggested follow-up (not applied in this PR):** move the
`OPENAI_API_KEY` check out of module scope and into the request handler
(or lazily instantiate the `OpenAI` client) so a missing key produces a
clean JSON 4xx/5xx from the route's existing `catch` block instead of
crashing the whole module/page.

---

## 4. `/api/compile` returns HTTP 500 — missing `pdflatex`

**Command:** `POST /api/compile` (verified live against `npm run dev`)
**Status:** FAILS with HTTP 500

**Reason for failure:**
Same root cause as issue #1 — `pdflatex` is not installed in this
environment, so `compileLatexToPdf` (`src/lib/latex.ts`) fails on the
first `execFile("pdflatex", ...)` call:

```
LaTeX compile failed (pdflatex):
(no log available)
```

**Fixture available:**
- `src/test/fixtures/sample-resume.tex` (same fixture as issue #1) —
  used as the request body for this manual check.
- The route's validation/error-handling/response-header logic is fully
  covered by mocked tests in
  `src/app/api/compile/__tests__/route.test.ts` (all pass).

**To unblock:** install `pdflatex` (TeX Live/MiKTeX) in the runtime
environment.

---

## New files added

```
vitest.config.ts
src/lib/__tests__/utils.test.ts
src/lib/__tests__/prompt.test.ts
src/lib/__tests__/latex.test.ts
src/app/api/optimize/__tests__/route.test.ts
src/app/api/compile/__tests__/route.test.ts
src/test/fixtures/sample-resume.tex
src/test/fixtures/sample-job-description.txt
```

## Other changes

- `src/lib/latex.ts`: exported `sanitizeInput` and `normalizeLatex` (were
  previously un-exported helpers) so they can be unit tested directly.
- `package.json`: added `test` (`vitest run`) and `test:watch` (`vitest`)
  scripts, plus `vitest`, `@vitejs/plugin-react`, and
  `vite-tsconfig-paths` as dev dependencies.
