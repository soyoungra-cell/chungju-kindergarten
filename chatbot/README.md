# 아이양육 상담 챗봇 (Claude) 안내

홈페이지 오른쪽 아래 챗봇 배지와 '육아상담 챗봇' 버튼을 누르면 홈페이지 안에서 채팅창이 열립니다.
답변은 Anthropic의 Claude가 이 폴더의 자료를 바탕으로 만듭니다.

## 구조

```
홈페이지(index.html, GitHub Pages)
   │  부모님 질문
   ▼
챗봇 서버(api/chat.js, Vercel)  ──  Claude API
   └ chatbot/instructions.md     상담 원칙·말투·지켜야 할 것
   └ chatbot/knowledge/*.md       참고자료
```

## 내용을 고치고 싶을 때

| 고칠 것 | 파일 |
|---|---|
| 상담 말투, 답변 길이, 지켜야 할 원칙 | `chatbot/instructions.md` |
| 어린이집 정보(운영시간, 프로그램, 연락처 등) | `chatbot/knowledge/01_center_info.md` |
| 신입 원아 오리엔테이션 안내 | `chatbot/knowledge/02_orientation.md` |
| 원 상담 가이드 / 상담 대본 | `chatbot/knowledge/03_counsel_guide.md`, `04_counsel_script.md` |
| 경기도육아종합지원센터 상담 사례집(2022) | `chatbot/knowledge/05_gyeonggi_casebook.md` |
| 첫 인사말, 추천 질문 버튼 | `index.html`의 `CHAT_WELCOME`, `CHAT_CHIPS` |

챗봇 서버는 GitHub의 main 가지에 있는 이 폴더를 직접 읽어요. 그래서 GitHub에서 .md 파일을 고치면 **다시 배포하지 않아도 10분 안에** 챗봇 답변에 반영됩니다.
새 자료를 넣으려면 `chatbot/knowledge/` 폴더에 `06_새자료.md`처럼 파일을 올리고, `chatbot/knowledge/files.txt`에 파일 이름을 한 줄 추가하세요.
참고: 이 폴더의 파일은 공개 저장소와 홈페이지 주소로 누구나 볼 수 있습니다. 개인정보는 넣지 마세요.

## 처음 한 번만 하는 설정 (Vercel)

1. Vercel 프로젝트 `chungju-kindergarten`에 챗봇 서버(`api/chat.js`, `package.json`, `vercel.json`)가 올라가 있습니다. `api/chat.js`를 고쳤을 때만 다시 배포하면 됩니다.
2. **Settings → Environment Variables**에 넣습니다.

| 이름 | 값 | 필수 |
|---|---|---|
| `ANTHROPIC_API_KEY` | Claude API 키 (console.anthropic.com → API Keys) | 필수 |
| `ALLOWED_ORIGINS` | 챗봇을 쓸 홈페이지 주소, 쉼표로 구분. 기본값 `https://soyoungra-cell.github.io` | 선택 |
| `CHAT_MODEL` | 사용할 모델. 기본값 `claude-opus-5-5` | 선택 |
| `CHATBOT_SOURCE_URL` | 상담 자료를 읽어올 주소. 기본값은 GitHub main 가지의 `chatbot/` 폴더 | 선택 |

3. Vercel 프로젝트 주소가 `chungju-kindergarten.vercel.app`이 아니면 `index.html`의 `CHAT_API_REMOTE` 한 줄을 실제 주소로 바꿉니다.
4. API 키는 절대 GitHub에 올리지 마세요. console.anthropic.com의 **Limits**에서 월 사용 한도를 정해두면 비용이 예상보다 커지지 않습니다.

## 비용과 안전장치

- 참고자료는 1시간 동안 저장(prompt caching)해 두고 재사용하므로, 같은 시간대의 질문은 훨씬 싸게 처리됩니다.
- 한 사람이 10분에 20번 넘게 질문하면 잠시 쉬도록 막습니다. 다른 사이트에서 이 챗봇 서버를 몰래 쓰지 못하도록 허용된 주소만 받습니다.
- 비용을 더 줄이고 싶다면 `CHAT_MODEL`을 `claude-sonnet-5-5`(중간) 또는 `claude-haiku-5-5`(가장 저렴)로 바꿀 수 있습니다. 답변 품질은 조금 달라질 수 있어요.
