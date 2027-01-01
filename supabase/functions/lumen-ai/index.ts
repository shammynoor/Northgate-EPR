// Lumen Sandbox: AI proxy for Supabase Edge Functions.
//
// The demo page sends { prompt, tier } here; this function checks the passcode,
// forwards the request to Claude and streams the answer back. Your Anthropic key
// stays in Supabase and never reaches the browser.
//
// Secrets to add in Supabase (Edge Functions > Secrets):
//   ANTHROPIC_API_KEY  your Anthropic key
//   DEMO_PASSCODE      the passcode you give to people you demo to
// Turn OFF "Verify JWT" for this function: it checks the demo passcode instead.
//
// Every request uses Claude Haiku at high effort. Fictional data only.

const MODEL = "claude-haiku-5-5";
const EFFORT = "high";
const ALLOWED_ORIGINS = ["https://shammynoor.github.io"];
const MAX_PROMPT_CHARS = 200000;
const PER_MINUTE = 40; // requests per visitor (approximate)
const MAX_TOKENS: Record<string, number> = { default: 12000, scribe: 16000, quick: 8000 };

const seen = new Map<string, number[]>();
function tooMany(who: string): boolean {
  const now = Date.now();
  const recent = (seen.get(who) || []).filter((t) => now - t < 60000);
  recent.push(now);
  if (seen.size > 2000) seen.clear();
  seen.set(who, recent);
  return recent.length > PER_MINUTE;
}

function sameText(a: string, b: string): boolean {
  // Constant-time comparison, so the passcode can't be guessed by timing.
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

Deno.serve(async (request: Request): Promise<Response> => {
  const key = Deno.env.get("ANTHROPIC_API_KEY") || "";
  const passcode = Deno.env.get("DEMO_PASSCODE") || "";
  const origin = request.headers.get("origin") || "";
  const originOk = ALLOWED_ORIGINS.includes(origin);
  const cors: Record<string, string> = {
    "Access-Control-Allow-Origin": originOk ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, x-demo-passcode",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
  const reply = (status: number, obj: unknown) =>
    new Response(JSON.stringify(obj), {
      status,
      headers: { ...cors, "content-type": "application/json" },
    });

  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  // Opening the address in a browser is a health check.
  if (request.method === "GET") {
    return reply(200, { ok: true, service: "lumen-ai", model: MODEL, effort: EFFORT, keySet: !!key, passcodeSet: !!passcode });
  }
  if (request.method !== "POST") return reply(405, { error: "Use POST." });
  if (!originOk) return reply(403, { error: "This site isn't allowed to use the AI service." });
  if (!key) return reply(500, { error: "The AI service has no Anthropic key set." });
  if (!passcode) return reply(500, { error: "The AI service has no demo passcode set." });

  const who = (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  if (tooMany(who)) return reply(429, { error: "Too many AI requests. Wait a minute and try again." });
  if (!sameText(request.headers.get("x-demo-passcode") || "", passcode)) {
    return reply(401, { error: "Wrong or missing demo passcode." });
  }

  let body: { prompt?: unknown; tier?: unknown };
  try {
    body = await request.json();
  } catch {
    return reply(400, { error: "Request body must be JSON." });
  }
  const prompt = body && typeof body.prompt === "string" ? body.prompt : "";
  if (!prompt.trim()) return reply(400, { error: "Empty prompt." });
  if (prompt.length > MAX_PROMPT_CHARS) return reply(413, { error: "Prompt too long." });

  let upstream: Response;
  try {
    upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS[String(body.tier)] || MAX_TOKENS.default,
        output_config: { effort: EFFORT },
        stream: true,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: request.signal,
    });
  } catch {
    return reply(502, { error: "The AI service couldn't reach Claude. Try again." });
  }

  if (!upstream.ok) {
    let detail = "";
    try {
      const j = await upstream.json();
      detail = (j && j.error && j.error.message) || "";
    } catch { /* no readable detail */ }
    // 401 means a bad Anthropic key, not a wrong passcode, so don't pass it on as 401.
    return reply(upstream.status === 401 ? 502 : upstream.status, {
      error: `Claude API error ${upstream.status}${detail ? ": " + detail : ""}`,
    });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: { ...cors, "content-type": "text/event-stream", "cache-control": "no-store" },
  });
});
