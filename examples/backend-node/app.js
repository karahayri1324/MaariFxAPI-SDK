// Dağıtıcı sunucu örneği (auth bazlı anahtar, mfx_auth_...). Her öğrenciye MaarifX'te bir alt kullanıcı açılır.
//   cp .env.example .env  →  npm install  →  npm start
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
import express from "express";
import multer from "multer";

const API_KEY = process.env.MAARIFX_API_KEY;
const BASE_URL = (process.env.MAARIFX_BASE_URL || "https://api2.ogretimsayfam.com").replace(/\/$/, "");
if (!API_KEY) { console.error("MAARIFX_API_KEY tanımlı değil (.env)"); process.exit(1); }

const app = express();
app.use(express.json());
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

// Örnek depo: tek JSON dosyası. Gerçekte kendi veritabanınızı kullanın.
const DB = new URL("./users.json", import.meta.url);
const users = existsSync(DB) ? JSON.parse(readFileSync(DB, "utf-8")) : {};
const kaydet = () => writeFileSync(DB, JSON.stringify(users, null, 2));
const ozet = (sifre, tuz = randomBytes(16).toString("hex")) => `${tuz}:${scryptSync(sifre, tuz, 32).toString("hex")}`;
const dogru = (sifre, kayit) => { const [tuz, h] = kayit.split(":"); return timingSafeEqual(Buffer.from(h, "hex"), scryptSync(sifre, tuz, 32)); };

async function maarifx(yol, secenek = {}) {
  const r = await fetch(BASE_URL + yol, { ...secenek, headers: { "X-API-Key": API_KEY, ...secenek.headers } });
  if (r.ok) return r;
  const y = await r.json().catch(() => ({}));
  throw Object.assign(new Error(y.error || `MaarifX HTTP ${r.status}`), { status: r.status });
}
const sar = (f) => (req, res) => f(req, res).catch((e) => { console.error(e.message); if (!res.headersSent) res.status(e.status || 500).json({ error: e.message }); else res.end(); });

function giris(req, res, next) {
  const [, b64 = ""] = (req.headers.authorization || "").split(" ");
  const [ad, ...s] = Buffer.from(b64, "base64").toString().split(":");
  const u = Object.hasOwn(users, ad) ? users[ad] : null;
  if (!u || !dogru(s.join(":"), u.sifre)) return res.status(401).json({ error: "Kullanıcı adı ya da şifre hatalı" });
  req.kullanici = u; next();
}

app.post("/register", sar(async (req, res) => {
  const { username, password, display_name, email } = req.body || {};
  if (typeof username !== "string" || typeof password !== "string" || !username || !password || username.includes(":")) return res.status(400).json({ error: "username ve password gerekli" });
  if (Object.hasOwn(users, username)) return res.status(409).json({ error: "Bu kullanıcı adı alınmış" });
  const r = await maarifx("/v1/users/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ external_id: username, display_name: display_name || username, email }) });
  const y = await r.json();
  users[username] = { sifre: ozet(password), maarifx_token: y.token };   // token bir daha gösterilmez
  kaydet();
  res.status(201).json({ username, daily_limit: y.daily_limit });
}));

// draw_on_image=true → hemen { requestId, inline_url, live_url } döner (sayfada maarifx-yerinde.js ile açın)
// draw_on_image=false → metin çözüm SSE olarak akar
app.post("/solve", giris, upload.single("image"), sar(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "image gerekli" });
  const ciz = req.body.draw_on_image !== "false";
  const form = new FormData();
  form.append("image", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname || "soru.png");
  form.append("text", req.body.text || "");
  form.append("draw_on_image", String(ciz));
  if (req.body.classLevel) form.append("classLevel", req.body.classLevel);   // çizimde zorunlu: 8, 9, 10, TYT, AYT, TYT/AYT
  if (ciz) form.append("async", "true");
  const kesici = new AbortController();
  res.on("close", () => kesici.abort());
  const r = await maarifx("/v1/solve", { method: "POST", headers: { "X-Sub-User-Token": req.kullanici.maarifx_token }, body: form, signal: kesici.signal });
  if (ciz) return res.status(202).json(await r.json());
  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  Readable.fromWeb(r.body).on("error", () => res.end()).pipe(res);
}));

app.get("/solve/:id", giris, sar(async (req, res) => res.json(await (await maarifx(`/v1/solve/${encodeURIComponent(req.params.id)}`)).json())));

app.listen(process.env.PORT || 3000, () => console.log(`Hazır: http://localhost:${process.env.PORT || 3000}`));
