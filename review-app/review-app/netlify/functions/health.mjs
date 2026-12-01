// 서버 설정 상태만 알려줍니다 (키 값은 절대 반환하지 않음)
import { authOn } from "../lib/auth.mjs";
const env = (k) => globalThis.Netlify?.env.get(k) ?? process.env[k];

export default async () =>
  Response.json({ ai: !!(env("GEMINI_API_KEY") || env("ANTHROPIC_API_KEY")), db: authOn() });

export const config = { path: "/api/health" };
