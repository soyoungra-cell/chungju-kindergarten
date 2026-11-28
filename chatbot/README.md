# 아이양육 상담 챗봇 (Claude) 안내

홈페이지의 챗봇 배지와 '육아상담 챗봇' 버튼을 누르면 Claude 상담 페이지가 새 탭으로 열립니다.

- 상담 페이지: https://claude.ai/artifact/F6feWagacSPeaR3PNd1fcc
- **어린이집 비용: 0원.** 부모님이 각자 Claude 계정(무료 가입)으로 로그인해서 쓰고, 답변은 부모님 계정의 이용량으로 처리됩니다.
- 부모님은 처음 질문할 때 "Claude 사용 허용" 창에서 허용을 한 번 눌러야 합니다.
- 무료 계정은 하루 이용 한도가 있어요. 한도에 닿으면 페이지가 어린이집 전화번호를 안내합니다.

## 구조

```
홈페이지(index.html) ── 버튼 ──▶ Claude 상담 페이지 (claude.ai)
                                   ├ index.html      채팅 화면
                                   └ knowledge.json  상담 원칙 + 참고자료
```

질문이 오면 페이지가 참고자료 중 질문과 가장 가까운 사례 4개를 골라, 상담 원칙·어린이집 정보·오리엔테이션 안내와 함께 Claude에게 보냅니다.
자료 전체를 매번 보내지 않으므로 부모님 무료 이용량을 아낄 수 있어요.

## 내용을 고치고 싶을 때

| 고칠 것 | 파일 |
|---|---|
| 상담 말투, 답변 길이, 지켜야 할 원칙 | `chatbot/instructions.md` |
| 어린이집 정보(운영시간, 프로그램, 연락처 등) | `chatbot/knowledge/01_center_info.md` |
| 신입 원아 오리엔테이션 안내 | `chatbot/knowledge/02_orientation.md` |
| 원 상담 가이드 / 상담 대본 | `chatbot/knowledge/03_counsel_guide.md`, `04_counsel_script.md` |
| 경기도육아종합지원센터 상담 사례집(2022) | `chatbot/knowledge/05_gyeonggi_casebook.md` |
| 첫 인사말, 추천 질문 버튼, 화면 | `chatbot/page/index.html` |

파일을 고친 뒤에는 두 단계가 필요합니다. Claude Code에게 "챗봇 자료 고쳤어, 다시 올려줘"라고 하면 대신 해줍니다.
1. `python3 chatbot/build_knowledge.py` 로 `chatbot/page/knowledge.json`을 다시 만듭니다.
2. `chatbot/page/index.html`과 `knowledge.json`을 같은 상담 페이지 주소로 다시 게시(publish)합니다.

새 자료를 넣으려면 `chatbot/knowledge/`에 `.md` 파일을 올리고 `chatbot/knowledge/files.txt`에 이름을 한 줄 추가하세요.
참고: 이 저장소와 상담 페이지의 자료는 누구나 볼 수 있습니다. 개인정보는 넣지 마세요.

## 공유 설정 (처음 한 번)

상담 페이지는 처음에 원장님만 열 수 있게 만들어져요. 부모님이 열 수 있도록
claude.ai에서 상담 페이지를 열고 **공유(Share)** 메뉴에서 **링크가 있는 사람 누구나 볼 수 있게** 바꿔 주세요.
