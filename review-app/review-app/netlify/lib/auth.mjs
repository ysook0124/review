// 공용: DB 연결, 비밀번호 해시, 로그인 쿠키
import crypto from "node:crypto";
import { neon } from "@neondatabase/serverless";
const env = (k) => globalThis.Netlify?.env.get(k) ?? process.env[k];

export const authOn = () => !!(env("DATABASE_URL") && env("SESSION_SECRET"));
export const json = (o, s = 200, h = {}) => Response.json(o, { status: s, headers: h });

let ready;
export async function db() {
  const q = neon(env("DATABASE_URL"));
  ready ??= (async () => {
    await q`CREATE TABLE IF NOT EXISTS users(
      id SERIAL PRIMARY KEY, username TEXT UNIQUE NOT NULL, pw TEXT NOT NULL,
      fails INT NOT NULL DEFAULT 0, locked_until TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await q`CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT NOT NULL)`;
    await q`CREATE TABLE IF NOT EXISTS user_data(
      user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  })().catch((e) => { ready = null; throw e; });
  await ready;
  return q;
}

// 비밀번호: scrypt + 사용자별 salt (평문은 저장하지 않음)
export const hash = (pw) => {
  const salt = crypto.randomBytes(16).toString("hex");
  return salt + ":" + crypto.scryptSync(pw, salt, 64).toString("hex");
};
export const verify = (pw, h) => {
  const [salt, k] = h.split(":"), a = Buffer.from(k, "hex"), b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// 로그인 쿠키: "id.만료.서명" (HttpOnly, 7일)
const sig = (s) => crypto.createHmac("sha256", env("SESSION_SECRET")).update(s).digest("base64url");
export const makeCookie = (id) => {
  const p = id + "." + (Date.now() + 7 * 864e5);
  return `rv=${p}.${sig(p)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${7 * 86400}`;
};
export const clearCookie = "rv=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0";
export function userId(req) {
  try {
    const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)rv=([^;]+)/);
    if (!m) return null;
    const [id, exp, s] = m[1].split(".");
    if (!s) return null;
    const a = Buffer.from(s), b = Buffer.from(sig(id + "." + exp));
    return a.length === b.length && crypto.timingSafeEqual(a, b) && Date.now() < +exp ? +id : null;
  } catch { return null; }
}

// 사용자 API 키: AES-256-GCM으로 암호화해 저장 (키는 SESSION_SECRET에서 파생, 화면으로는 절대 반환하지 않음)
const ekey = () => crypto.createHash("sha256").update(env("SESSION_SECRET")).digest();
export const enc = (t) => {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv("aes-256-gcm", ekey(), iv);
  const ct = Buffer.concat([c.update(t, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), ct].map((b) => b.toString("base64url")).join(".");
};
export const dec = (s) => {
  const [iv, tag, ct] = s.split(".").map((x) => Buffer.from(x, "base64url"));
  const d = crypto.createDecipheriv("aes-256-gcm", ekey(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString("utf8");
};
// 가장 먼저 가입한 계정 = 관리자 (AI API 키 설정 가능)
export async function isAdmin(id) {
  const r = await (await db())`SELECT min(id) AS m FROM users`;
  return Number(r[0]?.m) === id;
}
// 사이트에 저장된 AI 키(관리자가 화면에서 입력) → 없으면 환경변수
export async function getKeys() {
  const o = { gemini: env("GEMINI_API_KEY") || "", claude: env("ANTHROPIC_API_KEY") || "" };
  if (authOn()) {
    try {
      const r = await (await db())`SELECT k,v FROM settings WHERE k IN ('ai_key','claude_key')`;
      for (const x of r) { try { const v = dec(x.v); if (x.k === "ai_key") o.gemini = v; else o.claude = v; } catch {} }
    } catch {}
  }
  return o;
}
