// 사이트 공용 AI API 키(Gemini / Claude): 관리자만 저장·삭제·테스트, 값은 절대 반환하지 않음
import { db, userId, json, enc, dec, isAdmin, getKeys } from "../lib/auth.mjs";
const env = (k) => globalThis.Netlify?.env.get(k) ?? process.env[k];

const P = {
  gemini: { row: "ai_key", re: /^(?!sk-ant-)[A-Za-z0-9._~+\/=-]{20,512}$/, env: "GEMINI_API_KEY", msg: "Gemini API 키 형식이 아닙니다. 공백 없이 Google AI Studio에서 발급한 키 전체를 붙여 넣어 주세요. (AIza…, AQ.… 등 어떤 형식이든 실제 호출로 확인합니다.)" },
  claude: { row: "claude_key", re: /^sk-ant-[A-Za-z0-9_-]{20,300}$/, env: "ANTHROPIC_API_KEY", msg: "Claude API 키 형식이 아닙니다. sk-ant- 로 시작해야 합니다." },
};

// 키가 실제로 작동하는지 확인. Gemini는 실제 분석과 같은 generateContent 호출, Claude는 모델 목록 조회(토큰 미사용)
async function verify(provider, key) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000);
  try {
    const r = provider === "gemini"
      ? await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${env("GEMINI_MODEL") || "gemini-3.6-flash"}:generateContent`, {
          method: "POST", signal: ctl.signal, headers: { "x-goog-api-key": key, "content-type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: "ping" }] }] }) })
      : await fetch("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" }, signal: ctl.signal });
    if (r.ok) return { s: "ok" };
    const j = await r.json().catch(() => ({})), m = String(j.error?.message || j.error?.type || "");
    const bad = r.status === 401 || r.status === 403 || /api key|credential|authenticat|ACCESS_TOKEN|permission/i.test(m);
    return { s: bad ? "invalid" : "unknown", detail: m.slice(0, 140) };
  } catch { return { s: "unknown" }; } finally { clearTimeout(t); }
}
const badMsg = (provider, d = "") =>
  "키가 올바르지 않거나 권한이 없어 저장하지 않았습니다." + (d ? ` (서비스 응답: ${d})` : "") +
  (provider === "gemini" && /ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(d) ? " 일부 계정에서 AQ. 키를 Gemini API가 받아 주지 않는 문제가 보고되어 있어요. AI Studio에서 새 프로젝트로 키를 다시 만들어 보세요." : "");

export default async (req) => {
  const id = userId(req);
  if (!id) return json({ error: "로그인이 필요합니다." }, 401);
  try {
    const q = await db();
    const admin = await isAdmin(id);
    if (req.method !== "GET" && !admin) return json({ error: "관리자(가장 먼저 가입한 계정)만 설정할 수 있습니다." }, 403);

    if (req.method === "POST") { // 저장된 키 테스트
      const { provider } = await req.json().catch(() => ({}));
      if (!P[provider]) return json({ error: "알 수 없는 종류입니다." }, 400);
      const key = (await getKeys())[provider];
      if (!key) return json({ valid: "none" });
      const v = await verify(provider, key);
      return json({ valid: v.s, detail: v.detail || "" });
    }
    if (req.method === "PUT") {
      const { provider, key = "" } = await req.json().catch(() => ({}));
      const p = P[provider], k = String(key).trim();
      if (!p) return json({ error: "알 수 없는 종류입니다." }, 400);
      if (!p.re.test(k)) return json({ error: p.msg }, 400);
      const v = await verify(provider, k);
      if (v.s === "invalid") return json({ error: badMsg(provider, v.detail) }, 400);
      await q`INSERT INTO settings(k,v) VALUES(${p.row},${enc(k)}) ON CONFLICT(k) DO UPDATE SET v=EXCLUDED.v`;
      return json({ ok: true, verified: v.s === "ok" });
    }
    if (req.method === "DELETE") {
      const p = P[new URL(req.url).searchParams.get("provider")];
      if (!p) return json({ error: "알 수 없는 종류입니다." }, 400);
      await q`DELETE FROM settings WHERE k=${p.row}`;
      return json({ ok: true });
    }
    const rows = await q`SELECT k,v FROM settings WHERE k IN ('ai_key','claude_key')`;
    const out = { admin };
    for (const [name, p] of Object.entries(P)) {
      let hint = "";
      try { const r = rows.find((x) => x.k === p.row); if (r) hint = "…" + dec(r.v).slice(-4); } catch {}
      out[name] = { set: !!hint || !!env(p.env), hint: admin ? hint : "" };
    }
    out.set = out.gemini.set || out.claude.set;
    return json(out);
  } catch (e) {
    return json({ error: "서버 오류" }, 500);
  }
};

export const config = { path: "/api/key" };
