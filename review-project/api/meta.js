// 링크 → 제목 / 설명 / 자막 자동 수집 (YouTube)
import { YoutubeTranscript } from "youtube-transcript";

const videoId = (u) => {
  try {
    const x = new URL(u), h = x.hostname.replace(/^www\.|^m\./, "");
    if (h === "youtu.be") return x.pathname.slice(1);
    if (h === "youtube.com")
      return x.pathname.startsWith("/shorts/") ? x.pathname.split("/")[2] : x.searchParams.get("v");
  } catch {}
  return null;
};

export default async function handler(req, res) {
  const id = videoId(String(req.query.url || ""));
  if (!id) return res.status(400).json({ error: "지원하지 않는 링크입니다." });
  const out = { title: "", desc: "", transcript: "" };

  // 제목: oEmbed (키 불필요)
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" +
      encodeURIComponent("https://www.youtube.com/watch?v=" + id));
    if (r.ok) out.title = (await r.json()).title || "";
  } catch {}

  // 설명: YouTube Data API (YOUTUBE_API_KEY가 있을 때만)
  const k = process.env.YOUTUBE_API_KEY;
  if (k) {
    try {
      const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${k}`);
      const j = await r.json();
      out.desc = (j.items?.[0]?.snippet?.description || "").slice(0, 1000);
    } catch {}
  }

  // 자막: 비공식 방식이라 일부 영상(자막 없음/제한)은 실패할 수 있음 → 빈 문자열 → 제한적 분석
  try {
    const t = await YoutubeTranscript.fetchTranscript(id, { lang: "ko" })
      .catch(() => YoutubeTranscript.fetchTranscript(id));
    out.transcript = t.map((x) => x.text).join(" ").slice(0, 20000);
  } catch {}

  res.json(out);
}
