// 회원가입 / 로그인 / 로그아웃 / 내 정보
import { db, hash, verify, makeCookie, clearCookie, userId, json } from "../lib/auth.mjs";

export default async (req) => {
  try {
    const q = await db();
    if (req.method === "GET") {
      const id = userId(req);
      if (!id) return json({ user: null });
      const r = await q`SELECT username FROM users WHERE id=${id}`;
      return json({ user: r[0]?.username || null });
    }
    if (req.method !== "POST") return new Response(null, { status: 405 });
    const { action, username = "", password = "" } = await req.json().catch(() => ({}));
    if (action === "logout") return json({ ok: true }, 200, { "Set-Cookie": clearCookie });

    const u = String(username).trim().toLowerCase(), pw = String(password);
    if (!/^[a-z0-9_]{3,20}$/.test(u) || pw.length < 8 || pw.length > 100)
      return json({ error: "아이디는 영문 소문자·숫자·_ 3~20자, 비밀번호는 8자 이상이어야 합니다." }, 400);

    if (action === "signup") {
      try {
        const r = await q`INSERT INTO users(username,pw) VALUES(${u},${hash(pw)}) RETURNING id`;
        return json({ user: u }, 200, { "Set-Cookie": makeCookie(r[0].id) });
      } catch (e) {
        if (e.code === "23505") return json({ error: "이미 사용 중인 아이디입니다." }, 409);
        throw e;
      }
    }
    if (action === "login") {
      const r = (await q`SELECT id,pw,locked_until FROM users WHERE username=${u}`)[0];
      if (r?.locked_until && new Date(r.locked_until) > new Date())
        return json({ error: "로그인 시도가 너무 많습니다. 5분 뒤 다시 시도하세요." }, 429);
      if (!r || !verify(pw, r.pw)) {
        if (r) await q`UPDATE users SET
          fails = CASE WHEN fails>=4 THEN 0 ELSE fails+1 END,
          locked_until = CASE WHEN fails>=4 THEN now()+interval '5 minutes' ELSE locked_until END
          WHERE id=${r.id}`;
        return json({ error: "아이디 또는 비밀번호가 올바르지 않습니다." }, 401);
      }
      await q`UPDATE users SET fails=0 WHERE id=${r.id}`;
      return json({ user: u }, 200, { "Set-Cookie": makeCookie(r.id) });
    }
    return json({ error: "잘못된 요청입니다." }, 400);
  } catch (e) {
    return json({ error: "서버 오류: DATABASE_URL, SESSION_SECRET 설정을 확인하세요." }, 500);
  }
};

export const config = { path: "/api/auth" };
