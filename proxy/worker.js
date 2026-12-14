// Northgate EPR – AI proxy (Cloudflare Worker)
//
// Holds your Anthropic API key so it never appears in the public web page.
// The demo page sends { prompt, tier } here; this Worker forwards it to Claude
// and streams the reply back.
//
// Settings (Worker → Settings → Variables and Secrets):
//   ANTHROPIC_API_KEY  (secret, required)  your key from console.anthropic.com
//   DEMO_PASSCODE      (secret, recommended) passcode viewers must enter
//   ALLOWED_ORIGINS    (text, recommended)  e.g. https://shammynoor.github.io
//   MODEL_DEFAULT      (text, optional)     default: claude-sonnet-5-5
//   MODEL_QUICK        (text, optional)     default: claude-haiku-5-5
//   MAX_PROMPT_CHARS   (text, optional)     default: 200000
//
// Optional: a Cloudflare rate-limiting binding named LIMITER caps requests
// per visitor. Without it, the passcode and your Anthropic spend limit are
// the safeguards.

const TIERS = {
  default: { env: "MODEL_DEFAULT", model: "claude-sonnet-5-5", maxTokens: 8000 },
  quick: { env: "MODEL_QUICK", model: "claude-haiku-5-5", maxTokens: 2000 },
};

function sameText(a, b) {
  // Constant-time comparison so the passcode can't be guessed by timing.
  a = String(a || "");
  b = String(b || "");
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = String(env.ALLOWED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim().replace(/\/$/, ""))
      .filter(Boolean);
    const originOk = !allowed.length || allowed.includes(origin);
    const cors = {
      "Access-Control-Allow-Origin": originOk ? origin || "*" : "null",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type, x-demo-passcode",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
    const reply = (status, obj) =>
      new Response(JSON.stringify(obj), {
        status,
        headers: { ...cors, "content-type": "application/json" },
      });

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    // A plain visit (address bar or Cloudflare preview) is a health check: answer it from anywhere.
    if (request.method === "GET") {
      return reply(200, { ok: true, service: "northgate-ai-proxy", keySet: !!env.ANTHROPIC_API_KEY, passcodeSet: !!env.DEMO_PASSCODE });
    }
    if (!originOk) return reply(403, { error: "This site isn't allowed to use the proxy." });
    if (request.method !== "POST") return reply(405, { error: "Use POST." });
    if (!env.ANTHROPIC_API_KEY) return reply(500, { error: "The proxy has no API key set." });
    if (env.DEMO_PASSCODE && !sameText(request.headers.get("x-demo-passcode"), env.DEMO_PASSCODE)) {
      return reply(401, { error: "Wrong or missing demo passcode." });
    }
    if (env.LIMITER) {
      const who = request.headers.get("CF-Connecting-IP") || "anon";
      const { success } = await env.LIMITER.limit({ key: who });
      if (!success) return reply(429, { error: "Too many AI requests. Wait a minute and try again." });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return reply(400, { error: "Request body must be JSON." });
    }
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    const limit = Number(env.MAX_PROMPT_CHARS) || 200000;
    if (!prompt.trim()) return reply(400, { error: "Empty prompt." });
    if (prompt.length > limit) return reply(413, { error: "Prompt too long." });
    const tier = TIERS[body.tier] || TIERS.default;

    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: env[tier.env] || tier.model,
        max_tokens: tier.maxTokens,
        stream: true,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!upstream.ok) {
      let detail = "";
      try {
        const j = await upstream.json();
        detail = (j && j.error && j.error.message) || "";
      } catch {}
      return reply(upstream.status === 401 ? 502 : upstream.status, {
        error: `Claude API error ${upstream.status}${detail ? ": " + detail : ""}`,
      });
    }

    return new Response(upstream.body, {
      status: 200,
      headers: { ...cors, "content-type": "text/event-stream", "cache-control": "no-store" },
    });
  },
};
