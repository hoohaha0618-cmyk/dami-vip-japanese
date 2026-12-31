# 🌸 DAMI VIP JAPANESE

**다미 전용 1:1 일본어 쉐도잉 오피스** — 한 개의 `index.html` 로 동작하는 프라이빗 일본어 학습 가상 오피스.

- 라이브: https://hoohaha0618-cmyk.github.io/dami-vip-japanese/
- 대상: 일상 회화 · 초중급 (JLPT N4–N3 / A2–B1) · **듣기·말하기(쉐도잉) 중심**
- 모든 학습 기록은 서버 없이 그 브라우저의 `localStorage` 에만 저장됩니다.

## 무엇이 들어 있나

| 공간 | 내용 |
|---|---|
| 🏢 오피스 | 아이소메트릭 3D 오피스(원장실 · 접견실 · 커리큘럼·표현 분석실 · 프리토킹 라운지 · 아트리움) · 6인 전담 스쿼드 |
| 👑 6인 스쿼드 | **조인성** 총괄 원장 · **이투니** 실전 롤플레이 매니저 · **허남준** 쉐도잉·발음 코치 · **최현욱** 표현·어휘 코치 · **공유** 리스닝 코치 · **변우석** 일상 회화 튜터(학습 순서 가이드) |
| 🎙️ 부스 3곳 | ☕ 카페 주문(카페 ☕) · 🛍️ 쇼핑·계산·포장(쇼핑 🛍️) · 🍽️ 식당·약속 잡기(식당/약속 🍽️) — 롤플레잉·프리토킹·3초 문장 조립 |
| 🎬 영상 쉐도잉 시어터 | 일본어 팟캐스트·인터뷰 3편 · 30분 4단계 코스 · 무자막/일본어/일+한/한국어 즉시 전환 · 문장 반복 · 0.75/1.0/1.25x · 따라 말하기 채점 · 무기 창고 |
| 🗣️ 일상 회화 | 오늘의 패턴(〜てみてもいいですか？ / 〜ことにしました) · 문법 패턴 엔진(일본어 25종) · 무기 창고 키트 |
| 📊 레벨·리포트 | **데일리 레벨 테스트 10문제**(JLPT N4–N3 · 선택 8 + 듣기 1 + 말하기·영작 1 · 문항당 10점 = 100점 만점 · 약 5~7분 · 1/10 … 10/10 진행 · 10문제 전체 리뷰) · 4축(문법·어휘·유창성·맥락) 진단 · 주간 리포트 · 전체회의 결재 |
| 🇯🇵 후리가나 | 화면에 보이는 모든 일본어 한자에 `<ruby>` 히라가나 읽기(기본 ON) · 상단 **あ ルビ** 버튼으로 켜기/끄기 · 채점·TTS(`ja-JP`)는 원문(`ja`) 그대로 사용 |
| 🎧 리스닝 통화 | 매일 저녁 9시 통화(역할극/자유 대화) · 받아쓰기·채점 |

### 영상 쉐도잉 시어터 — 정직한 대본

| 슬롯 | 영상 | 길이 | 대본 |
|---|---|---|---|
| 입문 · N4 | お土産 — Souvenirs (Japanese with Shun, Ep279) `6O-1VrtMfk8` | 12:04 | 88줄 |
| 초급~중급 · N4 | タクシー — Taxi (Japanese with Shun, Ep280) `9nmHbGCVURE` | 13:46 | 109줄 |
| 실전 확장 · N4–N3 | お仕事インタビュー — What do you do? (Japanese with Shun) `ijKwamrUFkM` | 22:15 | 197줄 |

- **cues(ja/ko)는 지어낸 대화가 아닙니다.** 각 영상 ID 의 공개 타임스탬프 대본(**LingoDew** — YouTube 자동 자막 기반, 문장별 시작·끝 타임코드)을 그대로 옮겼습니다. 토큰 사이 공백과 분할된 자막 조각만 읽기 좋게 정리했고 내용·타임코드는 원문 그대로이며, 한국어(`ko`)는 학습용 번역입니다.
- 자동 자막의 명백한 오인식(예: 彫師→ポリシー, 岡崎→お家路, 10年前 조각 분리)만 최소한으로 바로잡았습니다.
- `videos.js` 의 `transcript.source / sourceUrl / basis:'verified-verbatim' / note` 에 근거를 그대로 남겼습니다.
- 영상마다 `practice` 10개 — 실제 대사 `t` 와 일치하며, 축약·연음(てる·ちゃう·んないと·い抜き)·리듬·억양·따라 말하기 힌트를 담았습니다.
- 참고: 세 영상 모두 채널의 임베드가 허용됨을 LingoDew 페이지 임베드로 확인했고, `Japanese with Shun` 의 인터뷰 영상(`ijKwamrUFkM`)은 화면에 박힌 자막이 없음을 프레임으로 확인했습니다. 팟캐스트 2편(Ep279·Ep280)은 같은 채널의 오디오 중심 포맷이지만 모든 프레임을 직접 확인하지는 못했습니다.
- 플레이어는 **영상당 딱 1번만** 마운트합니다(iframe 재로드 0 · 광고 0). 자막은 YouTube CC 가 아니라 앱이 `cues` 를 `player.getCurrentTime()` 에 맞춰 직접 그리므로, 무자막/일본어/일+한/한국어 전환이 0ms 입니다. 열면 기본은 **일+한(both)**, 첫 대사 전에는 인트로 안내가 표시됩니다.

### 🇯🇵 한자 후리가나(루비) — 기본 ON

- 화면에 보이는 일본어 한자에는 **문맥에 맞는 히라가나 읽기**가 `<ruby>漢字<rt>かんじ</rt></ruby>` 로 붙습니다 (예: 今日は → きょうは, 一人 → ひとり, 通ってる → とおってる).
- `src/furi.js` — `tools/furi_gen.py` 가 `src/*.js` 의 모든 문자열을 문장 단위로 형태소 분석(janome/IPADIC + 수동 보정표)해 만든 `FURI_MAP`(문장 → ruby HTML)과 폴백 사전 `FURI_DICT`(동적 조합·직접 입력용)를 담습니다.
- `furiHtml(text)` — HTML 이스케이프 + 후리가나. **원문 `ja` 필드는 그대로 두므로** 채점(`sameSentence` / `TVS.grade`)·TTS(`ja-JP`)는 `<rt>` 를 두 번 읽지 않습니다. 시어터 자막은 `data-ja` 속성에 원문을 함께 남깁니다.
- 고정 높이 `#vtSubBox`(데스크톱 128px / 모바일 132px)는 후리가나가 붙어도 넘치지 않게 `.tight` → `.tight2` → 긴 줄만 폰트를 미세 축소합니다 (3편 394줄 전부 검증 · 잘림 0 · 바깥 스크롤 0).
- 상단 **あ ルビ** 버튼으로 후리가나를 끄고 켤 수 있습니다(`html.no-furi rt{display:none}` · 설정은 이 기기에만 저장).
- 일본어를 고치거나 추가하면: `python3 tools/furi_gen.py && python3 tools/build.py`

### 듣기·말하기 중심 채점 (일본어)

- 구두점(。、！？「」『』)·공백은 채점하지 않습니다 → `sameSentence` 가 마침표만 다른 문장을 교정으로 보지 않습니다.
- **쉐도잉**: 글자 2-gram Dice 유사도로 정확/부분 엄격 채점 — 완전 일치 98점, 부분 일치 60~90점, 빠진 소리 안내, 한국어 입력 ≤32점, 단답 감점.
- **롤플레이**: 핵심 단어(keys) 충족도 + 길이. 동문서답은 ≤48점.
- 음성 인식(STT)·읽어주기(TTS) 언어는 **`ja-JP`**.

## 빌드 · 검증

```bash
python3 tools/build.py          # src/* → index.html (단일 파일)
python3 tools/theater_test.py   # 데이터·상태 헤드리스 검증 (브라우저 없음)
python3 tools/ui_smoke.py       # UI 부팅·시어터 헤드리스 스모크
python3 tools/verify.py         # 오피스 이동·대화 시뮬레이션
python3 tools/theater_e2e.py    # Playwright 실제 브라우저 E2E + 스크린샷 (Chromium 필요)
```

`theater_e2e.py` 환경 변수: `PLAYWRIGHT_BROWSERS_PATH`, `LD_LIBRARY_PATH` (시스템에 맞게).

## 구조

```
dami-vip-japanese/
  index.html            # 빌드 결과 (단일 파일, GitHub Pages 루트)
  preview.html / preview-mobile.html
  src/
    index.tpl.html      # HTML 골격 + 플레이스홀더
    body.html           # 화면 마크업
    style.css           # 웜 럭셔리 스튜디오 테마 (+ 사쿠라·코랄골드 포인트)
    furi.js             # 후리가나 데이터(FURI_MAP · FURI_DICT) + furiHtml() — tools/furi_gen.py 로 생성
    data.js             # 직원 6인 · 부스 3곳 · 오늘의 패턴 · 무기 창고 · 드릴 · 데일리 레벨 테스트 10문제 · 대화 데이터
    videos.js           # VIDEO_THEATER v2.0 — 일본어 영상 3편 + 타임스탬프 대본(cues) + practice
    state.js            # 상태(localStorage dvj_state_v1) · 로테이션 · 일본어 채점 엔진
    voice.js            # TTS/STT (ja-JP)
    patterns.js         # 일본어 문법 패턴 엔진 (dvj_patterns_v1)
    dialog.js           # 동적 대화 엔진 (dvj_dlg_v1)
    coach.js            # 드릴·리캡·약점·미션 (dvj_coach_v1)
    office.js           # 아이소메트릭 캔버스 오피스 엔진
    portraits.js        # 생성된 초상화 data URI
    ui.js               # 화면 · 시어터 · 시트
  portraits/            # 초상화 원본(JPG 512px)
  tools/                # build · furi_gen(후리가나 생성) · 테스트
```

## 프라이버시

- 개인정보 0: 실명·전화번호·주소·기존 계정은 들어 있지 않습니다. 이름은 `다미` / `DAMI` / `다미 대표`, 직원 닉네임 `이투니`(Ituni)만 사용합니다.
- Google Analytics 등 외부 추적 스크립트 없음. YouTube iframe 외의 외부 요청 없음.
- 6인 스쿼드 초상화는 지정된 프로필 사진을 정사각 크롭해 `portraits/`(512×512)에 원본, `src/portraits.js` 에 320×320 JPEG data URI 로 넣은 것입니다.
