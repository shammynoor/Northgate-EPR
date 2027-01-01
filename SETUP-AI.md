# Alternative: Supabase instead of Cloudflare

`supabase/functions/lumen-ai/index.ts` does the same job as the Cloudflare Worker. Use one or the other. It always uses Claude Haiku at high effort.

1. In a separate Supabase project, open **Edge Functions** and choose **Deploy a new function > Via Editor**. Name it `lumen-ai`, replace the sample code with the whole of `index.ts`, and deploy.
2. Turn **off** JWT verification in the function's settings. The function checks the demo passcode itself.
3. Under **Edge Functions > Secrets**, add `ANTHROPIC_API_KEY` and `DEMO_PASSCODE`.
4. Open `https://<project-ref>.supabase.co/functions/v1/lumen-ai`. It should show `"ok":true`, `"keySet":true` and `"passcodeSet":true`.
5. Put that address in `config.js` as `proxyUrl`.

The rest of this page covers the Cloudflare Worker.

---

# Turning on live AI for the GitHub copy

Inside Claude, Lumen Sandbox gets its AI from Claude itself. The GitHub Pages copy can't do that, so it sends AI requests to a small proxy that you run. The proxy holds your Anthropic API key, so the key never appears in the public web page. Viewers enter a demo passcode before they can use AI.

You'll need about 20–30 minutes, an Anthropic API account (pay as you go) and a free Cloudflare account. Menu names on these sites change from time to time, so the steps below may not match word for word.

## 1. Get an Anthropic API key

1. Go to https://console.anthropic.com and sign up or sign in. This is separate from your claude.ai subscription.
2. Add billing and some credit under **Billing** (or **Plans & billing**).
3. **Set a monthly spend limit** (under **Limits**), for example $25 (billing is in US dollars). This is your main protection against a shared link running up costs.
4. Under **API keys**, create a key named "Northgate demo". Copy it somewhere safe; it is shown only once. Don't put it in GitHub, an email or a chat.

## 2. Create the proxy on Cloudflare

1. Sign up at https://dash.cloudflare.com (free plan is fine).
2. Open **Workers & Pages** → **Create** → create a Worker (start from "Hello World"). Name it, for example, `northgate-ai`, and deploy it.
3. Choose **Edit code**, delete the sample code, paste in the whole of [`proxy/worker.js`](proxy/worker.js) from this repository, and **Deploy**.
4. In the Worker's **Settings → Variables and Secrets**, add:

   | Name | Type | Value |
   | --- | --- | --- |
   | `ANTHROPIC_API_KEY` | Secret | your key from step 1 |
   | `DEMO_PASSCODE` | Secret | a passcode you'll give to people you demo to |
   | `ALLOWED_ORIGINS` | Text | `https://shammynoor.github.io` |

   Deploy again if asked.
5. Copy the Worker's address, which looks like `https://northgate-ai.<your-name>.workers.dev`. Opening it in a browser should show `{"ok":true,...}`.

Every AI request uses Claude Haiku (`claude-haiku-5-5`), the lowest-cost Claude model. This is fixed in `worker.js`, so no Cloudflare setting can change it.

## 3. Point the app at the proxy

Edit [`config.js`](config.js) in this repository (on GitHub, open the file and click the pencil icon) and put the Worker address in:

```js
window.NG_AI_CONFIG = {
  proxyUrl: "https://northgate-ai.<your-name>.workers.dev",
};
```

Commit the change. GitHub Pages updates within a minute or two.

## 4. Try it

Open the GitHub Pages address and use any AI feature, such as an AI summary or **Create actions by voice**. The first time, the app asks for the demo passcode, and the browser remembers it. To forget a saved passcode, add `?resetai` to the end of the address.

## What runs where

- `index.html`: the app, the same build as the Claude artifact with two script tags added at the top.
- `config.js`: the proxy address. Leave it empty to run with no live AI.
- `ng-ai-proxy.js`: connects the app to the proxy and asks for the passcode. It does nothing inside Claude or when no proxy is set.
- `proxy/worker.js`: the Cloudflare Worker. It checks the passcode and the site address, forwards the request to Claude and streams the answer back.
- `tools/build.py`: makes `index.html` from the artifact's HTML.

Dictation still uses the browser's own speech recognition, so use Chrome or Edge and allow the microphone.

**Fictional data only.** Don't enter real patient information. This setup has none of the hosting, contracts or information-governance work that real patient data would need.
