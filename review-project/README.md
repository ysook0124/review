# Re:View

링크 등록 → AI 분석 → 퀴즈 → 통계로 이어지는 영상 학습 서비스.

## 폴더 구조
```
review-project/
├─ index.html        화면 전체 (탭 3개, 퀴즈, 통계)
├─ api/
│  ├─ health.js      서버 설정 상태 확인
│  ├─ meta.js        링크 → 제목·설명·자막 수집
│  ├─ analyze.js     AI 요약·분류·퀴즈 생성 (API 키는 여기서만 사용)
│  └─ sync.js        동기화 코드로 기록 저장/불러오기
├─ package.json
├─ .env.example      키를 넣는 칸
└─ .gitignore
```

## 로컬 실행
1. Node.js 18 이상 설치
2. `npm install`
3. `.env.example` 을 `.env.local` 로 복사하고 `ANTHROPIC_API_KEY=` 뒤에 키 입력
4. `npx vercel dev` 실행 → http://localhost:3000
   (api 폴더가 필요하므로 단순 HTML 서버로는 AI 기능이 동작하지 않습니다. 이 경우 자동으로 데모 모드가 됩니다.)

## Vercel 배포
1. GitHub에 새 저장소를 만들고 이 폴더를 올립니다 (`.env.local` 제외).
2. vercel.com → Add New → Project → 저장소 선택 → Deploy
3. Project → Settings → Environment Variables 에 `.env.example` 의 항목을 입력하고 Redeploy
4. (동기화) Vercel Storage / Marketplace에서 Upstash Redis를 만들어 프로젝트에 연결하면 환경변수가 자동 추가됩니다.

## 동작 확인
- 화면 상단이 파란색 "AI 연결됨"이면 정상, 노란색 "데모 모드"이면 키/서버 설정을 확인하세요.
- 동기화 카드는 Redis가 연결된 경우에만 나타납니다.

## 알아둘 한계
- 자막 수집은 비공식 방식이라 자막이 없거나 막힌 영상(특히 일부 Shorts)은 실패할 수 있습니다. 이때는 제목 기반 분류만 제공합니다.
- `/api/analyze` 는 주소를 아는 누구나 호출할 수 있어 키 사용량이 늘 수 있습니다. 공개 전에 API 제공사 콘솔에서 사용 한도를 꼭 설정하세요.
- 동기화 코드를 아는 사람은 해당 기록을 볼 수 있습니다. 로그인 기능은 아닙니다.
