const path = require("path");
const crypto = require("crypto");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const Database = require("better-sqlite3");

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "data.db");
const RESERVED = new Set(["api", "static", "assets", "admin", "stats", "favicon.ico", "robots.txt"]);
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.exec(`CREATE TABLE IF NOT EXISTS links (
  code TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  clicks INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_click_at INTEGER
)`);
const getLink = db.prepare("SELECT * FROM links WHERE code = ?");
const insertLink = db.prepare("INSERT INTO links (code, url, created_at) VALUES (?, ?, ?)");
const hitLink = db.prepare("UPDATE links SET clicks = clicks + 1, last_click_at = ? WHERE code = ?");

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'", "data:"],
  connectSrc: ["'self'"], objectSrc: ["'none'"], baseUri: ["'self'"], frameAncestors: ["'none'"] } } }));
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public"), { maxAge: "1h" }));

const createLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false,
  message: { error: "Bahut zyada requests. Thodi der baad try karo." },
});

function baseUrl(req) {
  return (process.env.BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
}
function genCode(len = 6) {
  const bytes = crypto.randomBytes(len);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
function normalizeUrl(input, req) {
  let raw = String(input || "").trim();
  if (!raw || raw.length > 2048) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = "https://" + raw;
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (u.hostname === new URL(baseUrl(req)).hostname) return null; // redirect loop se bachao
  return u.toString();
}

app.post("/api/shorten", createLimiter, (req, res) => {
  const url = normalizeUrl(req.body.url, req);
  if (!url) return res.status(400).json({ error: "Sahi URL daalo (http ya https)." });

  let code = String(req.body.alias || "").trim();
  if (code) {
    if (!/^[A-Za-z0-9_-]{3,30}$/.test(code))
      return res.status(400).json({ error: "Custom name: 3-30 chars, sirf letters, numbers, - aur _." });
    if (RESERVED.has(code.toLowerCase()))
      return res.status(400).json({ error: "Ye naam allowed nahi hai." });
    if (getLink.get(code)) return res.status(409).json({ error: "Ye custom name pehle se liya hua hai." });
  } else {
    for (let i = 0; i < 5; i++) { code = genCode(6 + (i > 2 ? 1 : 0)); if (!getLink.get(code)) break; }
  }
  try { insertLink.run(code, url, Date.now()); }
  catch { return res.status(409).json({ error: "Dobara try karo." }); }
  res.status(201).json({ code, url, shortUrl: `${baseUrl(req)}/${code}` });
});

app.get("/api/stats/:code", (req, res) => {
  const l = getLink.get(req.params.code);
  if (!l) return res.status(404).json({ error: "Link nahi mila." });
  res.json({ code: l.code, url: l.url, clicks: l.clicks, createdAt: l.created_at, lastClickAt: l.last_click_at });
});

app.get("/healthz", (_req, res) => res.send("ok"));

app.get("/:code", (req, res, next) => {
  if (!/^[A-Za-z0-9_-]{3,30}$/.test(req.params.code)) return next();
  const l = getLink.get(req.params.code);
  if (!l) return next();
  hitLink.run(Date.now(), l.code);
  res.set("Cache-Control", "no-store");
  res.redirect(302, l.url);
});

app.use((_req, res) => res.status(404).sendFile(path.join(__dirname, "public", "404.html")));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: "Server error." }); });

app.listen(PORT, () => console.log(`Shortly running on port ${PORT}`));
