/* Northgate EPR – AI connector for copies hosted outside Claude (e.g. GitHub Pages).
 *
 * Inside Claude the app gets AI from window.claude. Elsewhere, this file provides
 * the same interface by calling the AI proxy named in config.js. If no proxy is
 * set, it does nothing and the app behaves exactly as before (no live AI).
 * Dictation is left to the browser's own speech recognition.
 */
(function () {
  "use strict";
  var cfg = window.NG_AI_CONFIG || {};
  var proxy = String(cfg.proxyUrl || "").trim().replace(/\/+$/, "");
  if (!proxy || window.claude) return;

  var KEY = "ng-ai-passcode";
  try {
    if (/[?&]resetai\b/.test(location.search)) localStorage.removeItem(KEY);
  } catch (e) {}

  function stored() {
    try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; }
  }
  function store(v) {
    try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {}
  }

  var asking = null;
  function askPasscode(wrong) {
    if (asking) return asking;
    asking = new Promise(function (resolve) {
      var wrap = document.createElement("div");
      wrap.setAttribute("data-ng", "ai-passcode");
      wrap.style.cssText =
        "position:fixed;inset:0;z-index:2147483000;background:rgba(15,30,51,.45);display:flex;align-items:center;justify-content:center;font:14px 'IBM Plex Sans',system-ui,sans-serif";
      wrap.innerHTML =
        '<form role="dialog" aria-modal="true" aria-labelledby="ngaipt" style="background:#fff;border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.25);padding:20px 22px;width:340px;max-width:calc(100vw - 32px)">' +
        '<div id="ngaipt" style="font-weight:600;font-size:16px;color:#1f3657;margin-bottom:6px">Live AI passcode</div>' +
        '<div style="color:#4a5568;margin-bottom:12px;line-height:1.4">' +
        (wrong ? '<span style="color:#b42318">That passcode wasn\'t accepted.</span> ' : "") +
        "Enter the demo passcode to use live AI. It's remembered in this browser.</div>" +
        '<input type="password" autocomplete="off" aria-label="Passcode" style="width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #c5cfdc;border-radius:6px;font:inherit">' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">' +
        '<button type="button" data-k="cancel" style="padding:7px 14px;border:1px solid #c5cfdc;background:#fff;border-radius:6px;font:inherit;cursor:pointer">Cancel</button>' +
        '<button type="submit" style="padding:7px 14px;border:0;background:#30507a;color:#fff;border-radius:6px;font:inherit;font-weight:600;cursor:pointer">Use AI</button>' +
        "</div></form>";
      var form = wrap.querySelector("form");
      var input = wrap.querySelector("input");
      function done(v) {
        wrap.remove();
        asking = null;
        resolve(v);
      }
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var v = input.value.trim();
        if (v) { store(v); done(v); }
      });
      wrap.querySelector('[data-k="cancel"]').addEventListener("click", function () { done(""); });
      wrap.addEventListener("keydown", function (ev) { if (ev.key === "Escape") done(""); });
      document.body.appendChild(wrap);
      setTimeout(function () { input.focus(); }, 0);
    });
    return asking;
  }

  function fail(message, code) {
    var e = new Error(message);
    e.code = code || "error";
    return e;
  }

  async function post(prompt, tier, pass, signal) {
    return fetch(proxy, {
      method: "POST",
      headers: { "content-type": "application/json", "x-demo-passcode": pass },
      body: JSON.stringify({ prompt: String(prompt), tier: tier }),
      signal: signal,
    });
  }

  async function sample(prompt, opts) {
    opts = opts || {};
    var onText = typeof opts.onText === "function" ? opts.onText : function () {};
    // The app sets an effort level only for the ambient scribe; that maps to the proxy's
    // "scribe" tier. Everything else uses "default" (Haiku with the larger reply
    // allowance): with the small "quick" allowance, long record summaries could use up
    // the whole allowance before any text came back, leaving an empty answer.
    // The proxy decides the actual model for each tier.
    var tier = opts.effort ? "scribe" : "default";
    var pass = stored() || (await askPasscode(false));
    if (!pass) throw fail("Live AI needs the demo passcode.", "unavailable");

    var res;
    try {
      res = await post(prompt, tier, pass, opts.signal);
      if (res.status === 401) {
        store("");
        pass = await askPasscode(true);
        if (!pass) throw fail("Live AI needs the demo passcode.", "unavailable");
        res = await post(prompt, tier, pass, opts.signal);
      }
    } catch (e) {
      if (e && (e.name === "AbortError" || e.code)) throw e;
      throw fail("Couldn't reach the AI service. Check your connection and try again.", "network");
    }
    if (!res.ok) {
      var msg = "AI request failed (" + res.status + ").";
      try { var j = await res.json(); if (j && j.error) msg = j.error; } catch (e) {}
      if (res.status === 401) store("");
      throw fail(msg, res.status === 401 ? "unavailable" : "error");
    }

    // Read the Claude streaming reply (server-sent events) and pass the growing text on.
    var reader = res.body.getReader();
    var dec = new TextDecoder();
    var buf = "", text = "", stop = "", model = "";
    for (;;) {
      var r = await reader.read();
      if (r.done) buf += "\n\n";
      else buf += dec.decode(r.value, { stream: true });
      var parts = buf.split(/\r?\n\r?\n/);
      buf = parts.pop();
      for (var i = 0; i < parts.length; i++) {
        var data = parts[i].split(/\r?\n/).filter(function (l) { return l.indexOf("data:") === 0; })
          .map(function (l) { return l.slice(5).trim(); }).join("");
        if (!data || data === "[DONE]") continue;
        var ev;
        try { ev = JSON.parse(data); } catch (e) { continue; }
        if (ev.type === "message_start" && ev.message) {
          model = String(ev.message.model || "");
        } else if (ev.type === "content_block_delta" && ev.delta && typeof ev.delta.text === "string") {
          text += ev.delta.text;
          try { onText({ text: text }); } catch (e) {}
        } else if (ev.type === "message_delta" && ev.delta && ev.delta.stop_reason) {
          stop = ev.delta.stop_reason;
        } else if (ev.type === "error") {
          throw fail((ev.error && ev.error.message) || "The AI stopped with an error.");
        }
      }
      if (r.done) break;
    }
    if (!text.trim()) {
      throw fail(
        stop === "max_tokens" ? "The AI ran out of room before it started writing. Try again." :
        stop === "refusal" ? "The AI declined to answer this request." :
        "The AI sent back an empty answer" + (stop ? " (" + stop + ")" : "") + ". Try again.",
        "empty"
      );
    }
    return { text: text, truncated: stop === "max_tokens", modelApplied: model };
  }

  window.claude = {
    viaProxy: true,
    use: function (name) {
      return name === "sample" ? sample : null;
    },
  };
})();
