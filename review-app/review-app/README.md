# Re:View (Netlify + Neon + Gemini 영상 분석)

링크 하나만 등록하면 AI가 영상을 분석해 분류·요약·퀴즈를 만들고, 풀이 기록은 계정별로 저장합니다.
- **Gemini 키**: 영상의 화면과 음성을 직접 분석 (자막 불필요)
- **Claude 키**: 영상은 볼 수 없어 자막 기반으로 분석 (자막이 없으면 제목 기반 분류만)
- 두 키를 모두 저장하면 Gemini를 먼저 쓰고, 실패하면 Claude로 넘어갑니다.

## 폴더 구조
```
├─ public/index.html          화면 (로그인 + 탭 4개: 링크 등록·저장된 영상·퀴즈·통계)
├─ netlify/lib/auth.mjs       DB 연결, 비밀번호 해시, 로그인 쿠키, 키 암호화
├─ netlify/functions/
│  ├─ health.mjs   /api/health   설정 상태
│  ├─ auth.mjs     /api/auth     회원가입·로그인·로그아웃
│  ├─ data.mjs     /api/data     내 기록 저장/불러오기
│  ├─ key.mjs      /api/key      AI API 키(Gemini·Claude) 저장 (관리자 전용)
│  ├─ analyze.mjs  /api/analyze  Gemini 영상 분석 / Claude 자막 분석
│  └─ meta.mjs     /api/meta     (보조) 영상 제목
├─ netlify.toml, package.json, .env.example, .gitignore
```

## 설정
1. Neon에서 프로젝트를 만들고 Connection string → Netlify 환경변수 `DATABASE_URL`
2. 임의의 긴 문자열 → `SESSION_SECRET`
3. 배포 후 **가장 먼저 가입한 계정이 관리자**입니다. 로그인하면 「링크 등록」 탭 아래에 「AI API 키」 칸이 나옵니다.
4. Gemini 키(aistudio.google.com, `AIza...`)와 Claude 키(console.anthropic.com, `sk-ant-...`)를 각각 저장합니다. 둘 중 하나만 있어도 됩니다. 저장한 키는 모든 사용자의 분석에 쓰입니다. 키는 암호화되어 DB에 저장되고 화면에 다시 표시되지 않습니다.

## 사용 방법
로그인 → YouTube 링크 붙여 넣기 → 영상 분석하기 → 「저장된 영상」에 자동 누적 → 퀴즈(영상별·전체 랜덤·분야별) → 통계(저장된 영상 전체 기준)

처음 로그인하면 네온 하이라이트 튜토리얼이 자동으로 나오고, 상단 「튜토리얼 보기」로 다시 볼 수 있습니다.

## 알아둘 한계
- Claude 모드의 자막 수집은 비공식 방식이라 자막이 없거나 서버에서 가져오지 못하는 영상이 많을 수 있습니다.
- 분석 가능한 영상: **공개 YouTube 영상**(일반·Shorts). 비공개/일부공개, 연령·지역 제한 영상, TikTok·Instagram은 불가.
- Netlify 동기 함수 제한(60초) 때문에 분석은 앞 10분까지만 하고, 아주 긴 영상은 시간 초과로 실패할 수 있습니다.
- 모든 사용자가 관리자의 키 한도를 같이 씁니다. Gemini 무료 사용량 한도가 있으니 시연 전에 확인하세요.
- 영상·퀴즈 기록은 계정당 한 덩어리(약 900KB)로 저장되므로 수백 개 수준까지 쓸 수 있고, 가득 차면 저장 실패 알림이 뜹니다. 오래된 영상을 삭제하세요.
- Gemini 키는 AIza…, AQ.… 등 형식을 가리지 않고 실제 호출로 작동 여부를 확인합니다.
- AI 분석은 틀릴 수 있습니다. 퀴즈 해설의 시점(mm:ss)으로 영상에서 직접 확인할 수 있게 했습니다.
- 비밀번호 5회 실패 시 5분 잠금, 비밀번호 찾기는 없습니다. SESSION_SECRET을 바꾸면 저장된 AI 키는 다시 입력해야 합니다.
