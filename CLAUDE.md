# Lumen Sandbox (formerly Northgate EPR): notes for Claude Code

Lumen Sandbox is a **front-end prototype and demo** of an AI-native GP electronic patient record for UK general practice. It is a design reference and sales demo, not the production system. The production rebuild is a separate project, **Lumen** (its own repository). The fictional practice in the data is still called "Northgate Surgery".

Owner: Dr Shammy Noor (GP and Clinical Safety Officer). All patients, clinicians and practices are fictional.

## Rules
- **GitHub:** never push, open PRs or change repository settings unless Dr Noor explicitly asks ("upload to GitHub", "push"). Commit locally when work is done; push only on request.
- **Secrets:** the AI proxy (Supabase Edge Function `lumen-ai`, see `supabase/` and SETUP-AI.md) holds ANTHROPIC_API_KEY and DEMO_PASSCODE as secrets. Never print, commit or expose them. The demo passcode lives only in the viewer's browser localStorage.
- **Licensing:** the bundle contains SNOMED CT and dm+d data. The repository must stay private.
- **Patient safety in AI features:** the AI must not attribute statements to guidelines that don't contain them. Keep AI output framed as suggestions for the clinician.
- **UI changes:** make the change asked for and nothing else. Ask before redesigning. Keep the existing look (slate banner, NHS blue actions, sticky headers).

## How the code is laid out
- `index.html` is the whole app: one ~9 MB file containing a minified React bundle plus SNOMED/dm+d data. Edit it in place.
- The first `<head>` tags (robots meta, `config.js`, `ng-ai-proxy.js`) are injected by `tools/build.py` for running outside Claude. `build.py` is idempotent, so editing `index.html` directly is fine.
- `config.js` + `ng-ai-proxy.js`: route AI calls to the Supabase function when not running inside a Claude artifact.
- `supabase/functions/lumen-ai/index.ts`: the AI proxy (locked to claude-haiku-5-5 at high effort). Deployed by pasting into the Supabase dashboard, so a change here is not live until Dr Noor redeploys it.

## Editing the minified bundle safely
- Make edits with small Python scripts doing exact string replacement, and assert each target string occurs exactly once (`assert s.count(old) == 1`) before replacing.
- JSX helper aliases differ by module: `(0,c.jsx)`, `(0,p.jsx)`, `(0,B.jsx)`, `(0,T.jsx)`, `(0,_.jsx)` and others. Copy the alias used in the surrounding code.
- Useful globals: `window.__ngNav(page, args)` (pages: home, book, record, consult, addpt, demos, prehx, workflow; record tabs: summary, consults, meds, problems, results, docs, care), `window.__ngDB` (current data). Data is stored in IndexedDB.
- Custom CSS lives in `<style id="ng-aibtn">`. New rules are prepended, so older `!important` rules later in the block can win; check for conflicts.
- Data upgrades run in `ngDetailL(db)` = `ng2WW(ngLife(ngDetail(db)))`, each gated by a flag (e.g. `ngLife1`, `ng2WW1`).
- Prescriptions go through `ngSign(...)` / `ngSignC(...)` (simulated EPS passcode signing) before issuing.

## Checking a change
1. `python3 tools/check.py` must print `syntax OK`.
2. Open `index.html` in Chrome (or with Playwright) and exercise the changed screen. The guided demos (Demo button, top left) cover scribe, timeline, problem/medicine context, actions and pre-consultation history.
3. Check the browser console for errors.
