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
