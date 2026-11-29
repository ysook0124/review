// 동기화 코드 기반 저장/불러오기 (Upstash Redis REST)
const U = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const T = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const cmd = (a) => fetch(U, { method: "POST", headers: { Authorization: "Bearer " + T }, body: JSON.stringify(a) }).then((r) => r.json());

export default async function handler(req, res) {
  if (!U || !T) return res.status(501).json({ error: "동기화 저장소가 설정되지 않았습니다." });
  const c = String(req.query.code || "");
  if (!/^[A-Za-z0-9]{16,64}$/.test(c)) return res.status(400).json({ error: "코드 형식 오류" });
  const key = "review:" + c;
  try {
    if (req.method === "PUT") {
      const body = JSON.stringify(req.body || {});
      if (body.length > 900000) return res.status(413).json({ error: "데이터가 너무 큽니다." });
      await cmd(["SET", key, body]);
      return res.json({ ok: true });
    }
    const r = await cmd(["GET", key]);
    res.json(r.result ? JSON.parse(r.result) : null);
  } catch (e) {
    res.status(502).json({ error: "저장소 오류" });
  }
}
