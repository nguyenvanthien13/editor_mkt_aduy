const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

try {
  fs.readFileSync(path.join(__dirname, ".env"), "utf8").split(/\r?\n/).forEach(line => {
    const match = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (match && !(match[1] in process.env)) process.env[match[1]] = match[2];
  });
} catch {}

const PORT = Number(process.env.PORT || 3000);
const USER = process.env.ADMIN_USER || "admin";
const PASS = process.env.ADMIN_PASS || "Admin@12345";
if (process.env.NODE_ENV === "production" && (!process.env.ADMIN_USER || !process.env.ADMIN_PASS)) {
  throw new Error("Set ADMIN_USER and ADMIN_PASS in the hosting environment before starting.");
}

const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const UP = path.join(DATA, "uploads");
const DBF = path.join(DATA, "leads.json");
fs.mkdirSync(UP, { recursive: true });

const load = () => { try { return JSON.parse(fs.readFileSync(DBF, "utf8")); } catch { return []; } };
const save = rows => fs.writeFileSync(DBF, JSON.stringify(rows, null, 1));
const salt = crypto.randomBytes(16);
const hash = value => crypto.scryptSync(String(value), salt, 32);
const expectedPass = hash(PASS);
const expectedUser = hash(USER);
const safeEqual = (value, expected) => crypto.timingSafeEqual(hash(value), expected);
const sessions = new Map();
const fails = new Map();
const posts = new Map();

const cookies = req => Object.fromEntries((req.headers.cookie || "").split(";").map(part => part.trim().split("=")).filter(part => part[0]));
const authed = req => {
  const token = cookies(req).sid;
  const expires = sessions.get(token);
  if (expires && expires > Date.now()) return token;
  sessions.delete(token);
  return null;
};
const need = (req, res, next) => authed(req) ? next() : res.status(401).json({ error: "Chưa đăng nhập" });
const hit = (map, key, max, windowMs) => {
  const now = Date.now();
  const values = (map.get(key) || []).filter(time => now - time < windowMs);
  map.set(key, values);
  return values.length >= max;
};

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "8mb" }));
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin"
  });
  next();
});

app.post("/api/login", (req, res) => {
  const ip = req.ip;
  if (hit(fails, ip, 5, 10 * 60 * 1000)) return res.status(429).json({ error: "Sai quá nhiều lần, thử lại sau 10 phút" });
  const { username = "", password = "" } = req.body || {};
  if (!safeEqual(username, expectedUser) || !safeEqual(password, expectedPass)) {
    fails.get(ip).push(Date.now());
    return res.status(401).json({ error: "Sai tên đăng nhập hoặc mật khẩu" });
  }
  fails.delete(ip);
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + 8 * 60 * 60 * 1000);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.set("Set-Cookie", "sid=" + token + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800" + secure);
  res.json({ ok: true });
});
app.post("/api/logout", (req, res) => {
  sessions.delete(cookies(req).sid);
  res.set("Set-Cookie", "sid=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax");
  res.json({ ok: true });
});
app.get("/api/me", (req, res) => res.json({ admin: !!authed(req) }));

app.post("/api/leads", (req, res) => {
  if (hit(posts, req.ip, 20, 60 * 60 * 1000)) return res.status(429).json({ error: "Gửi quá nhiều" });
  posts.get(req.ip).push(Date.now());
  const body = req.body || {};
  const record = body.rec || {};
  const clip = (value, max) => String(value || "").slice(0, max);
  const name = clip(record.name, 100);
  const phone = clip(record.phone, 30);
  if (!name.trim() || phone.replace(/\D/g, "").length < 8) return res.status(400).json({ error: "Thiếu họ tên hoặc số điện thoại hợp lệ" });

  const id = Date.now().toString(36) + crypto.randomBytes(3).toString("hex");
  const files = [];
  (Array.isArray(body.imgs) ? body.imgs.slice(0, 6) : []).forEach((data, index) => {
    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(data || "");
    if (!match) return;
    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length > 600000) return;
    const filename = id + "_" + index + "." + (match[1] === "jpeg" ? "jpg" : match[1]);
    fs.writeFileSync(path.join(UP, filename), buffer);
    files.push(filename);
  });

  const rows = load();
  rows.unshift({
    id, name, phone,
    email: clip(record.email, 120),
    pkg: clip(record.pkg, 120),
    note: clip(record.note, 2000),
    texts: (Array.isArray(record.texts) ? record.texts.slice(0, 6) : []).map(text => clip(text, 2000)),
    images: files,
    createdAt: Date.now()
  });
  save(rows);
  res.json({ ok: true });
});

app.get("/api/leads", need, (req, res) => res.json(load()));
app.delete("/api/leads/:id", need, (req, res) => {
  const rows = load();
  const lead = rows.find(row => row.id === req.params.id);
  if (!lead) return res.status(404).json({ error: "Không tìm thấy dữ liệu" });
  (lead.images || []).forEach(file => {
    try { fs.unlinkSync(path.join(UP, path.basename(file))); } catch {}
  });
  save(rows.filter(row => row.id !== lead.id));
  res.json({ ok: true });
});
app.get("/api/img/:file", need, (req, res) => {
  const file = path.basename(req.params.file);
  if (!/^[\w]+\.(jpg|png|webp)$/.test(file)) return res.sendStatus(400);
  const fullPath = path.join(UP, file);
  return fs.existsSync(fullPath) ? res.sendFile(fullPath) : res.sendStatus(404);
});

app.use(express.static(path.join(__dirname, "public")));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log("Server listening on port " + PORT));
