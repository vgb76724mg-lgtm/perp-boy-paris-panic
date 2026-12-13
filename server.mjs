// Paris Panic PRIVATE PREVIEW server (unlisted, noindex). Static files + own play counter behind a secret token.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
const ROOT = path.resolve(process.cwd());
const PORT = Number(process.env.PORT || 3000);
const TOKEN = process.env.STATS_TOKEN || "";
const DATA = process.env.COUNTER_FILE || path.join(ROOT, ".counter.json");
let C = { views: 0, starts: 0, visitors: {}, started: {}, since: new Date().toISOString() };
try { C = JSON.parse(fs.readFileSync(DATA, "utf8")); } catch {}
const save = () => { try { fs.writeFileSync(DATA, JSON.stringify(C)); } catch {} };
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".ttf": "font/ttf", ".webmanifest": "application/manifest+json", ".json": "application/json", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".wav": "audio/wav" };
const BOT = /bot|crawl|spider|curl|wget|python|headless|preview|facebookexternalhit|slackbot|twitterbot/i;
const vid = (req) => crypto.createHash("sha256").update((req.socket.remoteAddress || "") + "|" + (req.headers["user-agent"] || "") + "|paris-preview").digest("hex").slice(0, 12);
function body(req) { return new Promise((res) => { let b = ""; req.on("data", (d) => { b += d; if (b.length > 2000) req.destroy(); }); req.on("end", () => res(b)); }); }
http.createServer(async (req, res) => {
  const u = new URL(req.url || "/", "http://x");
  res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (u.pathname === "/robots.txt") { res.writeHead(200, { "content-type": "text/plain" }); return res.end("User-agent: *\nDisallow: /\n"); }
  if (u.pathname === "/api/ev" && req.method === "POST") {
    const ua = String(req.headers["user-agent"] || "");
    let k = ""; try { k = JSON.parse(await body(req)).k; } catch {}
    if (!BOT.test(ua)) { const v = vid(req); if (k === "view") { C.views++; C.visitors[v] = 1; } if (k === "start") { C.starts++; C.started[v] = 1; } save(); }
    res.writeHead(204); return res.end();
  }
  if (u.pathname === "/api/stats") {
    const t = String(req.headers["x-stats-token"] || "");
    if (!TOKEN || t.length !== TOKEN.length || !crypto.timingSafeEqual(Buffer.from(t), Buffer.from(TOKEN))) { res.writeHead(401, { "content-type": "application/json" }); return res.end('{"error":"unauthorized"}'); }
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    return res.end(JSON.stringify({ preview: "paris-round2", since: C.since, views: C.views, visitors: Object.keys(C.visitors).length, starts: C.starts, players: Object.keys(C.started).length }));
  }
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith("/")) p += "index.html";
  let f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  if (!fs.existsSync(f) && fs.existsSync(f + "/index.html")) f = f + "/index.html";
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory() || path.basename(f).startsWith(".")) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream", "cache-control": f.endsWith(".html") ? "no-store" : "public, max-age=300" });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, "0.0.0.0", () => console.log("paris preview on " + PORT));
