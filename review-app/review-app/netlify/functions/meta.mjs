// (보조) 링크 → 영상 제목. 자막은 수집하지 않습니다.
import { userId, authOn } from "../lib/auth.mjs";

export default async (req) => {
  if (authOn() && !userId(req)) return Response.json({ error: "로그인이 필요합니다." }, { status: 401 });
  const u = new URL(req.url).searchParams.get("url") || "";
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(u));
    return Response.json({ title: r.ok ? (await r.json()).title || "" : "" });
  } catch {
    return Response.json({ title: "" });
  }
};

export const config = { path: "/api/meta" };
