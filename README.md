# MRPG: Shadow Land 🗡️

**마피아 RPG 멀티플레이어 브라우저 게임** — Node.js WebSocket 서버 + 다크 판타지 HTML/CSS/JS 프론트엔드

---

## 🚀 초대 코드 시스템

### 방 만들기
1. 닉네임 입력 → **방 만들기** 클릭
2. 4자리 방 코드(예: `A3BK`)가 자동 생성됩니다
3. **📋 코드 복사** 또는 **🔗 초대 링크 복사** 버튼으로 친구에게 공유

### 방 참가하기
- **코드 직접 입력**: 닉네임 + 4자리 코드 입력 → 참가하기
- **초대 링크 클릭**: `https://your-app.up.railway.app/?room=A3BK` 형태의 URL → 자동으로 코드 입력됨
- URL로 접속 시 상단에 **고정 초대 배너**가 표시되어 안내

### 재접속
- 게임 중 새로고침해도 세션이 유지됩니다
- 같은 방 코드와 플레이어 ID로 자동 재접속

---

## 📁 파일 구조

```
mrpg-shadow-land/
├── server.js              # Node.js WebSocket 게임 서버
├── package.json           # npm 설정 (Railway 배포용)
├── Procfile               # Railway 프로세스 파일
├── .gitignore
├── README.md
└── public/
    ├── index.html         # 로비 화면 (방 만들기/참가/코드 공유)
    ├── game.html          # 메인 게임 화면
    ├── css/
    │   ├── main.css       # 다크 판타지 기본 스타일
    │   └── game.css       # 게임 전용 스타일
    └── js/
        ├── ws.js          # WebSocket 클라이언트
        ├── lobby.js       # 로비 로직
        ├── game.js        # 핵심 게임 로직
        ├── map.js         # 맵 시스템
        ├── combat.js      # 전투/UI
        └── effects.js     # 시각 효과
```

---

## 🛠️ 로컬 실행

```bash
npm install
npm start
# http://localhost:3000 에서 여러 탭으로 멀티플레이 테스트
```

---

## ☁️ Railway 배포

1. GitHub에 push
   ```bash
   git init && git add . && git commit -m "MRPG Shadow Land"
   git push origin main
   ```
2. [Railway](https://railway.app) → **New Project → Deploy from GitHub**
3. 환경변수 없이도 자동으로 `process.env.PORT` 사용

---

## 🎮 게임 기능

### 방/초대 코드
- 4자리 영숫자 방 코드 자동 생성 (혼동 방지용 문자 제외)
- `/?room=XXXX` URL 파라미터 지원 → 자동 코드 입력 + 상단 초대 배너
- 코드/링크 클립보드 복사 버튼
- 빈 방 10분 후 자동 삭제

### 역할 & 플레이어
| 역할 | 팀 | ATK | DEF | HP | 특징 |
|------|------|-----|-----|----|----|
| 🔵 시민 | 시민 | 3 | 2 | 4 | 증거 수집 |
| 🟦 탱커 | 시민 | 4 | 5 | 8 | 높은 방어 |
| 🟩 힐러 | 시민 | 3 | 3 | 6 | 회복 능력 |
| 🔴 마피아 | 마피아 | 5 | 3 | 6 | 시민 제거 |
| 🟣 스파이 | 마피아 | 3 | 2 | 4 | 정보 수집 |

### 맵
- 5×4 그리드, 20개 고유 구역 (황금 평원, 어둠의 숲, 수정 동굴 등)
- 구역별 지형 보너스, 몬스터, 기믹
- 턴 진행에 따른 구역 폐쇄 (경고 → 폐쇄)

### 몬스터 (9종)
늑대, 유령, 화염 정령, 좀비, 독수리, 크리스탈 골렘(보스), 뱀파이어, 얼음 정령, 어둠의 기사(보스)

### 기믹 (12종)
보물상자, 연금술 단지, 마력의 제단, 전이 포탈, 비밀 통로, 저주의 석판, 별빛 샘물, 번개 제단, 신성한 방패, 생명의 나무, 어둠의 거울, 마법석

### 상태 효과 (11종)
중독, 빙결, 화상, 마비, 흡혈, 저주, 축복, 은신, 광분, 보호막, 독성화염

### 턴 시스템
- 동시 행동, 120초 타이머 (색상 단계별 경고)
- 완료 후 10초 내 취소 가능
- 사망 시 자동 관전 모드

---

## 🔌 WebSocket API

| 메시지 | 방향 | 설명 |
|--------|------|------|
| `create_room` | C→S | 방 생성 (name, origin) |
| `join_room` | C→S | 방 참가 (name, code) |
| `room_created` | S→C | 방 생성 완료 (code, id, inviteUrl) |
| `joined_room` | S→C | 방 참가 완료 (code, id, isHost) |
| `rejoined` | S→C | 재접속 완료 |
| `lobby_update` | S→C | 로비 상태 브로드캐스트 |
| `ready_toggle` | C→S | 준비 상태 토글 |
| `start_game` | C→S | 게임 시작 (호스트 전용) |
| `game_starting` | S→C | 게임 시작 알림 → 리디렉션 |

---

## ✅ 구현 완료

- [x] 4자리 방 코드 자동 생성 및 중복 방지
- [x] 방 만들기 / 코드로 참가 분리 UI
- [x] 초대 링크 (`?room=XXXX`) URL 파라미터 자동 처리
- [x] 상단 고정 초대 배너 (링크 클릭 시)
- [x] 방 코드 / 링크 클립보드 복사 버튼
- [x] 재접속 (existingId + code) 지원
- [x] 빈 방 10분 자동 정리
- [x] 풀 멀티플레이 게임 (맵/역할/전투/기믹/심판)

## 🔜 추후 개선 가능 항목

- [ ] 방 목록 공개 브라우저
- [ ] 방 비밀번호 옵션
- [ ] 게임 종료 후 재매칭 로직 개선
- [ ] 모바일 터치 최적화
