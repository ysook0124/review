// 서버 설정 상태만 알려줍니다 (키 값은 절대 반환하지 않음)
export default function handler(req, res) {
  res.json({
    ai: !!process.env.ANTHROPIC_API_KEY,
    sync: !!((process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) &&
             (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)),
  });
}
