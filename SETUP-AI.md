# Live AI for the GitHub copy

Inside Claude, Lumen Sandbox gets its AI from Claude itself. The GitHub Pages copy can't do that, so it sends AI requests to a small Supabase function that you run. The function holds your Anthropic API key, so the key never appears in the public web page. Viewers enter a demo passcode before they can use AI.

Menu names on these sites change from time to time, so the steps may not match word for word.

## 1. Get an Anthropic API key

1. Open https://platform.claude.com/settings/keys and sign in. This is separate from a claude.ai subscription.
2. Check the account has credit, and **set a monthly spend limit**. This is the main protection against a shared link running up costs.
3. Create a key that belongs to one workspace (for example, Default). Copy it; it is shown only once. Don't put it in GitHub, an email or a chat.

## 2. Create the function in Supabase

1. In a separate Supabase project, open **Edge Functions** and choose **Deploy a new function > Via Editor**. Name it `lumen-ai`.
2. Replace all the sample code with the whole of [`supabase/functions/lumen-ai/index.ts`](supabase/functions/lumen-ai/index.ts), then deploy.
3. Turn **off** JWT verification in the function's settings. The function checks the demo passcode itself.
4. Under **Edge Functions > Secrets**, add:

   | Name | Value |
   | --- | --- |
   | `ANTHROPIC_API_KEY` | your key from step 1 |
   | `DEMO_PASSCODE` | a passcode you'll give to people you demo to |

5. Open `https://<project-ref>.supabase.co/functions/v1/lumen-ai`. It should show `"ok":true`, `"keySet":true` and `"passcodeSet":true`.

The function accepts requests only from `https://shammynoor.github.io`. If the site moves, change `ALLOWED_ORIGINS` in the code and deploy again. Every request uses Claude Haiku at high effort.

## 3. Point the app at the function

Put the function's address in [`config.js`](config.js) as `proxyUrl`. GitHub Pages updates within a few minutes.

## 4. Try it

Use any AI feature, such as an AI summary. The first time, the app asks for the demo passcode, and the browser remembers it. To forget a saved passcode, add `?resetai` to the end of the address. Free Supabase projects can pause when unused, so check before a demo.

## What runs where

- `index.html`: the app, the same build as the Claude artifact with script tags added at the top.
- `config.js`: the function's address. Leave it empty to run with no live AI.
- `ng-ai-proxy.js`: connects the app to the function and asks for the passcode. It does nothing inside Claude or when no address is set.
- `supabase/functions/lumen-ai/index.ts`: checks the passcode and the site address, forwards the request to Claude and streams the answer back.
- `tools/build.py`: makes `index.html` from the artifact's HTML.

Dictation uses the browser's own speech recognition, so use Chrome or Edge and allow the microphone.

**Fictional data only.** Don't enter real patient information. This setup has none of the hosting, contracts or information-governance work that real patient data would need.
