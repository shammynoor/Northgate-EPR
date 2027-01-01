// Northgate EPR – settings for copies hosted outside Claude (e.g. GitHub Pages).
//
// proxyUrl: the address of your AI proxy: the Supabase function in
// supabase/functions/lumen-ai (or the Cloudflare Worker in proxy/worker.js).
// Leave it empty to run without live AI.
window.NG_AI_CONFIG = {
  proxyUrl: "https://cvljbfouatfufwnivnon.supabase.co/functions/v1/lumen-ai",
};
