# 🪜 사다리타기 게임 (Flask Web App)

Flask + Canvas + Web Audio API로 만든 인터랙티브 사다리타기 게임입니다.
참가 인원과 이름, 결과 항목을 직접 정하고 사다리를 타면 **팡파레 · 색종이 · 결과 팝업**이 함께 나옵니다.

<p align="center">
  <img src="assets/preview.jpg" alt="사다리타기 게임 미리보기" width="100%">
</p>

### 🔗 바로 플레이

- **웹 (GitHub Pages):** https://m1nseokshin.github.io/ladder-game/
- **소스 코드:** https://github.com/m1nseokshin/ladder-game

> GitHub Pages 버전은 서버 없이 브라우저에서 사다리를 생성하는 정적 버전입니다.
> 로컬 Flask 버전과 동일한 규칙·화면을 사용합니다.

---

## ✨ 주요 기능

| 기능 | 설명 |
| --- | --- |
| 인원 설정 | `+` / `−` 버튼으로 2명 ~ 12명까지 설정 |
| 이름 · 결과 입력 | 참가자 이름과 하단 결과(당첨/벌칙 등)를 자유롭게 편집 |
| 예시 채우기 | 점심 내기 · 당첨/꽝 · 역할 분담 프리셋을 원클릭으로 채움 |
| 개별 출발 | 위쪽 참가자 이름을 누르면 그 사람만 사다리를 탐 |
| 전체 출발 | 모든 참가자가 동시에 내려가며 경로가 색으로 그려짐 |
| 결과 공개 | 도착한 순서대로 하단 결과 카드의 `?` 가 열림 |
| 최종 연출 | 전원 도착 시 **팡파레 사운드 + 색종이 + 결과 팝업** |
| 사운드 | 우측 상단 `🔊 사운드` 버튼으로 음소거 가능 |
| 결과 복사 | 팝업에서 전체 결과를 클립보드로 복사 |

> 사운드는 외부 음원 파일 없이 Web Audio API로 실시간 합성합니다.
> 브라우저 정책상 **첫 클릭 이후** 소리가 활성화됩니다.

---

## 🚀 실행 방법

### 방법 1. VS Code에서 바로 실행 (F5)
1. VS Code에서 이 폴더(`leadergame`)를 엽니다.
2. **F5** 를 누르고 `Python: Flask (사다리타기 게임)` 을 선택합니다.
3. 터미널에 표시되는 주소로 접속합니다. → `http://127.0.0.1:5001`

### 방법 2. 터미널에서 실행
```bash
# 1) 패키지 설치 (최초 1회)
pip install -r requirements.txt

# 2) 서버 실행
python3 app.py

# 3) 브라우저 접속
# http://127.0.0.1:5001
```

---

## 📁 파일 구조

```
leadergame/
├── app.py                  # Flask 서버 · 사다리 생성 알고리즘
├── index.html              # GitHub Pages용 정적 버전
├── requirements.txt
├── README.md
├── assets/                 # README 미리보기 이미지
├── .vscode/launch.json     # F5 실행 설정
├── templates/
│   └── index.html          # Flask 렌더링용 템플릿
└── static/
    ├── css/style.css
    ├── images/fanfare.svg  # 결과 팝업 팡파레 일러스트
    └── js/
        ├── ladder.js       # 보드 렌더링 · 애니메이션 · 팝업
        ├── ladder-data.js  # 정적 버전용 사다리 생성기
        ├── sound.js        # Web Audio 효과음 · 팡파레 합성
        └── confetti.js     # 색종이 파티클
```

---

## 🔌 API

### `POST /api/generate`

요청
```json
{
  "names": ["민석", "지수", "준호", "서연"],
  "results": ["당첨 🎉", "꽝 😭", "커피 ☕", "간식 🍪"]
}
```

응답(요약)
```json
{
  "num_players": 4,
  "levels": 12,
  "names": ["민석", "지수", "준호", "서연"],
  "results": ["당첨 🎉", "꽝 😭", "커피 ☕", "간식 🍪"],
  "bridges": [{ "from": 0, "to": 1, "level": 0 }],
  "paths": [[{ "col": 0, "level": 0 }]],
  "matches": [{ "startIndex": 0, "name": "민석", "targetIndex": 2, "result": "커피 ☕" }]
}
```

- 가로선은 같은 높이에서 서로 붙지 않도록 생성되어 **삼거리/교차가 생기지 않습니다.**
- 경로는 서버에서 계산하므로 화면 크기와 무관하게 결과가 항상 일치합니다.

### `GET /api/health`
서버 상태 확인용 (`{"status": "ok"}`)

---

## 🧠 사다리 생성 원리

1. `levels` 개의 높이마다 왼쪽부터 가로선을 놓습니다. 가로선을 놓으면 한 칸 건너뛰어 이웃한 가로선과 겹치지 않게 합니다.
2. 모든 세로줄이 최소 한 번은 옮겨 갈 수 있도록 부족한 가로선을 보강합니다.
3. 각 참가자에 대해 위에서 아래로 이동하며 `오른쪽 가로선 → 오른쪽`, `왼쪽 가로선 → 왼쪽`으로 열을 갱신해 최종 도착 열을 구합니다.

---

## 📝 참고

- Flask 개발 서버(`debug=True`)는 수업·로컬 테스트용입니다.
- 배포 시에는 `debug=False` 로 바꾸고 `gunicorn` 같은 WSGI 서버 사용을 권장합니다.
  (Vercel은 정적 HTML에 적합하며, Flask는 Render · Railway · PythonAnywhere 등을 주로 사용합니다.)
