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
| `src/lib/__tests__/model-config.test.ts` | ✅ 6/6 passed |
| `src/lib/__tests__/openai.test.ts` | ✅ 3/3 passed |
| `src/app/api/optimize/__tests__/route.test.ts` | ✅ 5/5 passed |
| `src/app/api/compile/__tests__/route.test.ts` | ✅ 4/4 passed |

**Total: 33 passed, 1 skipped, 0 hard failures** in the unit/route test suite.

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

## 3. `/api/optimize` returns HTTP 500 — missing `OPENAI_API_KEY` (RESOLVED)

**Command:** `POST /api/optimize` (verified live against `npm run dev`)
**Status:** Previously failed with an unhandled module-crash error page;
**now returns a clean 500 with the error message**.

**Original problem:**
`src/lib/openai.ts` used to throw at **module load time** if
`OPENAI_API_KEY` was not set, which crashed the entire route module
(generic Next.js error page with a full server stack trace) instead of
going through the route's own try/catch.

**Fix applied in this branch:**
`src/lib/openai.ts` now exports `getAiClient()`, which is called inside
`POST`'s `try` block (`src/app/api/optimize/route.ts`) and reads the active
provider from the new `model.config.json` (see "Provider config switch"
below):

- `provider: "openai"` — only now does it check `OPENAI_API_KEY`; if
  missing, it throws inside the handler's `try`, so the route's existing
  `catch` returns a clean `500 Missing OpenAI API Key!` text response
  (verified live).
- `provider: "ollama"` — `OPENAI_API_KEY` is **not required at all**; the
  client points at the local Ollama base URL instead (verified live —
  request reaches `http://localhost:11434/v1` and fails only with
  "Connection error" because no Ollama server is running in this sandbox).

There is still **no `.env` / `.env.local` file** checked in (it's
gitignored); `.env.example` was added documenting `OPENAI_API_KEY` for the
`"openai"` provider.

**Fixture available:**
- `src/app/api/optimize/__tests__/route.test.ts` mocks `@/lib/openai`'s
  `getAiClient` entirely (400 on missing fields, 502 on empty model output,
  500 + message on thrown errors, markdown-fence stripping — all pass).
- `src/lib/__tests__/openai.test.ts` covers `getAiClient` for both
  providers (OpenAI client config + missing-key error, Ollama client
  pointed at `model.config.json`'s `ollama.baseUrl`).
- `src/lib/__tests__/model-config.test.ts` covers loading/validating
  `model.config.json`.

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

---

## Provider config switch (OpenAI ⇄ local Ollama)

Added `model.config.json` at the project root, read by
`src/lib/model-config.ts` and consumed by `src/lib/openai.ts`'s
`getAiClient()`:

```json
{
  "provider": "openai",
  "openai": { "defaultModel": "gpt-4o-mini" },
  "ollama": { "baseUrl": "http://localhost:11434/v1", "model": "llama3" }
}
```

- `"provider": "openai"` — uses `OPENAI_API_KEY` from the environment
  against the real OpenAI API; the UI's selected model overrides
  `openai.defaultModel` if provided.
- `"provider": "ollama"` — points the same OpenAI SDK client at a local
  Ollama instance's OpenAI-compatible endpoint (`ollama.baseUrl`) and
  always uses `ollama.model`, ignoring `OPENAI_API_KEY` entirely.

Switching providers only requires editing `model.config.json` and
restarting the server (the config is cached per server process). See the
README's "Switching between OpenAI and a local Ollama model" section.

## New files added

```
vitest.config.ts
model.config.json
.env.example
src/lib/model-config.ts
src/lib/__tests__/utils.test.ts
src/lib/__tests__/prompt.test.ts
src/lib/__tests__/latex.test.ts
src/lib/__tests__/model-config.test.ts
src/lib/__tests__/openai.test.ts
src/app/api/optimize/__tests__/route.test.ts
src/app/api/compile/__tests__/route.test.ts
src/test/fixtures/sample-resume.tex
src/test/fixtures/sample-job-description.txt
```

## Other changes

- `src/lib/latex.ts`: exported `sanitizeInput` and `normalizeLatex` (were
  previously un-exported helpers) so they can be unit tested directly.
- `src/lib/openai.ts`: replaced the eagerly-constructed `openai` client
  with `getAiClient()`, a provider-aware factory driven by
  `model.config.json` (see above).
- `src/app/api/optimize/route.ts`: uses `getAiClient()` instead of the
  static `openai` import; the requested `model` from the UI is only used
  for the `"openai"` provider, the `"ollama"` provider always uses
  `model.config.json`'s `ollama.model`.
- `package.json`: added `test` (`vitest run`) and `test:watch` (`vitest`)
  scripts, plus `vitest` and `vite-tsconfig-paths` as dev dependencies.
