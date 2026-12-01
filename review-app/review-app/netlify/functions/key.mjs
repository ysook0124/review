// 사이트 공용 AI API 키(Gemini / Claude): 관리자만 저장·삭제, 값은 절대 반환하지 않음
import { db, userId, json, enc, dec, isAdmin } from "../lib/auth.mjs";
const env = (k) => globalThis.Netlify?.env.get(k) ?? process.env[k];

const P = {
  gemini: { row: "ai_key", re: /^AIza[0-9A-Za-z_-]{30,60}$/, env: "GEMINI_API_KEY", msg: "Gemini API 키 형식이 아닙니다. AIza 로 시작해야 합니다." },
  claude: { row: "claude_key", re: /^sk-ant-[A-Za-z0-9_-]{20,300}$/, env: "ANTHROPIC_API_KEY", msg: "Claude API 키 형식이 아닙니다. sk-ant- 로 시작해야 합니다." },
};

export default async (req) => {
  const id = userId(req);
  if (!id) return json({ error: "로그인이 필요합니다." }, 401);
  try {
    const q = await db();
    const admin = await isAdmin(id);
    if (req.method === "PUT" || req.method === "DELETE") {
      if (!admin) return json({ error: "관리자(가장 먼저 가입한 계정)만 설정할 수 있습니다." }, 403);
      let provider;
      let key = "";
      if (req.method === "PUT") ({ provider, key = "" } = await req.json().catch(() => ({})));
      else provider = new URL(req.url).searchParams.get("provider");
      const p = P[provider];
      if (!p) return json({ error: "알 수 없는 종류입니다." }, 400);
      if (req.method === "DELETE") {
        await q`DELETE FROM settings WHERE k=${p.row}`;
        return json({ ok: true });
      }
      const k = String(key).trim();
      if (!p.re.test(k)) return json({ error: p.msg }, 400);
      await q`INSERT INTO settings(k,v) VALUES(${p.row},${enc(k)}) ON CONFLICT(k) DO UPDATE SET v=EXCLUDED.v`;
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
