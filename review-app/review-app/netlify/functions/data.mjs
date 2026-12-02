// 로그인한 사용자의 영상 목록·퀴즈 기록 저장/불러오기
import { db, userId, json } from "../lib/auth.mjs";

export default async (req) => {
  const id = userId(req);
  if (!id) return json({ error: "로그인이 필요합니다." }, 401);
  try {
    const q = await db();
    if (req.method === "PUT") {
      const d = await req.json().catch(() => null), s = JSON.stringify(d || {});
      if (!d || !Array.isArray(d.videos) || !Array.isArray(d.records))
        return json({ error: "잘못된 데이터입니다." }, 400);
      if (s.length > 900000)
        return json({ error: "저장 용량을 초과했습니다. 오래된 영상을 삭제해 주세요." }, 413);
      await q`INSERT INTO user_data(user_id,data) VALUES(${id},${s}::jsonb)
              ON CONFLICT(user_id) DO UPDATE SET data=EXCLUDED.data, updated_at=now()`;
      return json({ ok: true });
    }
    const r = await q`SELECT data FROM user_data WHERE user_id=${id}`;
    return json(r[0]?.data || null);
  } catch (e) {
    return json({ error: "저장소 오류" }, 500);
  }
};

export const config = { path: "/api/data" };
