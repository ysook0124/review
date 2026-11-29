# Re:View (Netlify + Neon + 로그인)

링크 등록 → AI 분석 → 퀴즈 → 통계. 아이디/비밀번호 로그인으로 계정별 기록을 Neon DB에 저장합니다.

## 폴더 구조
```
review-app/
├─ public/index.html            화면 (로그인 화면 + 탭 3개)
├─ netlify/
│  ├─ lib/auth.mjs              DB 연결, 비밀번호 해시, 로그인 쿠키
│  └─ functions/
│     ├─ health.mjs   /api/health   설정 상태
│     ├─ auth.mjs     /api/auth     회원가입·로그인·로그아웃
│     ├─ data.mjs     /api/data     내 기록 저장/불러오기
│     ├─ meta.mjs     /api/meta     링크 → 제목·설명·자막 (로그인 필요)
│     └─ analyze.mjs  /api/analyze  AI 요약·퀴즈 (로그인 필요, API 키는 여기서만 사용)
├─ netlify.toml / package.json / .env.example / .gitignore
```

## 1. Neon DB 만들기
1. neon.com 가입 → Create project
2. 대시보드의 Connection string(`postgresql://...`)을 복사 → `DATABASE_URL` 값
3. 테이블(users, user_data)은 첫 요청 때 자동으로 만들어집니다. 따로 SQL을 실행할 필요 없습니다.

## 2. SESSION_SECRET 만들기
터미널에서 `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` 를 실행해 나온 값을 사용합니다.

## 3. Netlify 배포
1. GitHub 저장소에 이 폴더의 내용을 올립니다 (.env 제외).
2. app.netlify.com → Add new project → Import an existing project → GitHub → 저장소 선택 → Deploy
3. Project configuration → Environment variables 에 `ANTHROPIC_API_KEY`, `DATABASE_URL`, `SESSION_SECRET` 입력
4. Deploys → Trigger deploy → Deploy site

## 로컬 실행
`npm install` → `.env.example` 을 `.env` 로 복사 후 값 입력 → `npx netlify dev`

## 동작 확인
- 로그인 화면이 보이면 DB 설정 정상, 회원가입 후 영상 등록 → 새로고침 → 로그인 유지/기록 유지 확인
- 상단이 파란색 "AI 연결됨"이면 AI 키 정상

## 알아둘 점
- 비밀번호는 scrypt 해시로만 저장하고, 비밀번호 5회 실패 시 5분간 잠깁니다. 로그인은 7일 유지됩니다.
- 비밀번호 찾기 기능은 없습니다(이메일을 받지 않음). 잊으면 Neon 대시보드에서 해당 사용자를 삭제하고 다시 가입해야 합니다.
- 기록은 사용자별로 JSON 하나로 저장하는 단순 구조입니다. 사용자가 많아지면 테이블을 나눠야 합니다.
- 자막 수집은 비공식 방식이라 일부 영상은 실패할 수 있습니다. AI 분석이 시간 초과로 실패하면 자막을 줄여 보세요.
