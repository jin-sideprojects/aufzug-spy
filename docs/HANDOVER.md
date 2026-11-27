# 업무 인수인계서: Stickman Elevator Spy

- 작성: 2026-11-27
- 기준 커밋: `bb0cac4` (main, 원격에 푸시됨)
- 테스트: **499개 통과** (58개 파일, `npm test`)
- 저장소: `D:\3d-video-studio\stickman-elevator-spy`, 원격 `https://github.com/jin-sideprojects/aufzug-spy`

이 문서는 다음 담당 에이전트가 바로 이어서 일할 수 있게 정리한 것이다. 더 자세한 결정 기록은 `CLAUDE.md`, 기획 원본은 `docs/superpowers/specs/2026-11-27-stickman-elevator-spy-design.md`에 있다. **둘을 먼저 읽고, 충돌하면 사용자에게 묻는다.**

---

## 1. 프로젝트 한 줄 요약

졸라맨 비밀요원이 엘리베이터를 직접 운전하며 빌딩 위에서 아래로 내려가 빨간 문의 문서를 모두 모으고 1층 출구로 탈출하는 9:16 세로 액션 게임이다. 웹 기술(Canvas, Vite)로 만들고 Capacitor 8로 Android 앱을 빌드한다. 캠페인은 10스테이지이고, 1~3스테이지는 무료다(구매 기능은 아직 없음).

## 2. 사용자와 일하는 방식

- **대화는 한국어로 한다.** 사용자는 결과와 확인 목록을 중시하고, 실기(휴대폰)로 직접 확인한다.
- 이 저장소는 **커밋 후 `origin main` 푸시까지 허락**되어 있다. **강제 푸시와 이력 변경은 금지.** 커밋 메시지 끝에 `Co-Authored-By` 줄을 붙여 왔다.
- **TDD**: 테스트를 먼저 쓰고 실패를 확인한 뒤 구현한다. 기능 하나마다 `npm test` 통과 → 커밋·푸시.
- 큰 요청은 사용자가 "설계 문서 → 계획 → 승인 → 구현" 순서를 원한 적이 있다(3라운드). 작은 요청("이 기능만 추가해")은 바로 구현했다.
- "결정"(사용자가 정함)과 "제안"(바꿔도 됨)을 구분해서 보고한다. 사용자가 답하지 않은 제안은 기본값으로 진행하고 그 사실을 알린다.
- 기능을 끝내면 스틸이나 녹화를 보여 주고, APK를 다시 빌드해 휴대폰에 설치한 뒤 **사용자가 직접 확인할 항목 목록**을 준다.

## 3. 반드시 지킬 규칙 (어기면 테스트가 실패하거나 사용자가 거절함)

| 규칙 | 내용 |
|---|---|
| 결정론 | 게임 규칙은 `src/sim/`의 `step(world, cmd)` 안에서만 바꾼다. 난수는 `world.rng`만 쓴다. `src/sim`에서 `Math.random`·`Date.now`·`performance.now` 금지(테스트가 검사). 삼각함수 대신 산술 사용(점프는 포물선). |
| 해시 | 새 게임 상태는 `world` 안의 평범한 값으로 둔다. 그러면 `worldHash`에 자동으로 들어간다. 기능마다 해시 테스트를 하나씩 둔다. |
| 색 | 색 값은 `src/render/theme.js`에만 둔다(dark=밤 네온 기본, light=낮). 두 테마의 키 구조가 같아야 한다. |
| 글자 | 화면 글자는 `src/i18n/en.json` 키로만 쓴다. |
| 금지 | 피 표현 금지(사망은 회색 → 블록 흩어짐). 원작 Elevator Action의 이름·그래픽·소리 금지. |
| 읽기 전용 | 스튜디오 `D:\3d-video-studio\growkaz-stickman-studio`와 `vendor/growkaz/`는 수정 금지. 필요하면 `src/render/stickman.js` 어댑터에서 처리. |
| stage01 | 손으로 만든 스테이지다. `tools/make-stages.mjs`는 stage01을 건드리지 않는다. 1스테이지 길이(사람 1분 남짓)는 그대로 둔다. **방탄 아이템·히든문은 stage01에 넣지 않기로 사용자가 결정**했다(폭탄 2개는 있음). |

## 4. 실행·테스트·빌드

```bash
npm i                                   # 처음 한 번
npm run dev                             # http://localhost:5178 (포트 고정)
npm test                                # vitest 전체
node tools/botrate.mjs [stage01,...] [30]   # 스테이지별 봇 클리어율. DEATHS=1 죽은 층, FEATURES=1 봇이 아이템·봉쇄 사용
node tools/botrun.mjs stage01 1,2,3     # 시드별 봇 한 판 결과
node tools/autowait.mjs                 # 자동 엘리베이터 없이 못 가는 층·최악 대기 표
node tools/make-stages.mjs              # stage02~10 재생성(stage01 제외)
node tools/stills.mjs --round3 [--only a,b]   # 3라운드·폭탄 스틸 → out/stills/r3_*.png (개발 서버 필요)
node tools/record.mjs --query "stage=stage01&bot=1&seed=6" --out out/clear.mp4 --max 400
```

- **Android 빌드**: `powershell -File tools/android-build.ps1`
  - 웹 빌드, `cap sync`, `gradlew assembleDebug`를 한 번에 한다.
  - 결과물: `android/app/build/outputs/apk/debug/app-debug.apk`(약 5.4MB)
  - SDK `D:\Android\Sdk`, JDK `D:\Android\Jdk\temurin-21\jdk-21.0.12.1+1`(Java 21 필수)
- **휴대폰 설치**: Redmi Note 9S, 무선 디버깅, adb 기기 ID `38cb7631`
  ```powershell
  & "C:\Users\hissh\.bubblewrap\android_sdk\platform-tools\adb.exe" -s 38cb7631 install -r android\app\build\outputs\apk\debug\app-debug.apk
  ```
  - 실행: `adb shell am start -n com.jinsideprojects.aufzugspy/.MainActivity`
  - 로그 확인: `logcat --pid=<pid>`. 정상일 때도 `libmigui.so` 오류와 `hiddenapi` 경고가 보이는데, 둘 다 MIUI 시스템 것이다.
- **URL 옵션**: `?stage=stage01~stage10|proto` `?seed=N` `?theme=dark|light` `?play=1` `?tune=1` `?record=1[&bot=1]` `?stagetheme=`
- **녹화·스틸 도구**는 스튜디오의 Playwright를 읽기 전용으로 import하고, 개발 서버(5178)가 떠 있어야 한다. `out/`은 git 제외.

## 5. 코드 지도

```
src/sim/      결정론 시뮬레이션 (60Hz)
  world.js      createWorld / step 순서 / worldHash
  elevator.js   운전·자동·호출(requestCall), el.press·el.call.btn(화살표 표시용)
  player.js     이동·점프·엎드리기·문 들어가기·호출·사격, armorT/armorItem
  enemy.js      생성기(stepSpawner), 변종, 엘리베이터 탑승
  combat.js     총알·방탄 흡수·킥·깔림·전등·사망·재시작(loseLife)
  docs.js       빨간 문(문서)·히든문·파란 문 봉쇄 들어가기, 탈출
  items.js      바닥 아이템 표 ITEM_KINDS (현재 armor 하나)
  bombs.js      복도 폭탄
  building.js   스테이지 파일 검증(문·아이템·폭탄 위치 규칙)
  difficulty.js 난이도 프리셋 해석(variants는 standard에서 상속 안 됨)
  constants.js  모든 수치
src/render/   view.js(빌딩·HUD·장면), fx.js(효과), theme.js(색), scenery.js, stickman.js, shatter.js
src/game/     scenes(title/settings/play/clear/fail, clear→play로 다음 스테이지), stages.js(캠페인·로더)
src/dev/      bot.js(스크립트 플레이어), tune, preview, demo, brand
stages/       stage01~10.json, proto.json, difficulty.json(easy/normal/standard/hard/elite)
tests/        sim·render·game·input — src와 같은 구조, fixtures/mini.json(3층)
tools/        위 4절의 도구들 + android-build.ps1, make-icons.mjs, stopmeasure.mjs
```

## 6. 현재 게임 규칙 요약 (지금 코드 기준)

- **엘리베이터**
  - ▲▼를 누른 만큼 운전한다. 짧게 탭하면 정확히 한 층 움직이고, 손을 떼면 가까운 층에 서도록 돕는다(멈춤 보조).
  - 자동 엘리베이터는 모든 층에 1.5초씩 선다. 탄 채로 ▼를 누르면 엎드린다.
  - 빈 수동·화물 엘리베이터는 통로 앞에서 ▲▼로 부른다. 그 범위(문에서 60px) 안에서는 ▼가 엎드리기가 아니라 호출이 된다.
- **적**
  - 파란 문에서 나오고, 높게 또는 낮게 쏘겠다고 예고한 뒤 쏜다.
  - 생성은 분산된다: 쓴 문은 10초 쉬고, 직전 문과 적이 있는 층은 제외하며, ±3층 안의 문을 우선한다.
  - 엘리베이터를 타고 플레이어 층으로 온다.
  - 변종: 빠른 요원(×1.5 속도), 방패 요원(앞에서 오는 총알을 막고, 조준 중일 때만 맞음).
- **사격**
  - 서서 쏘면 높게, 엎드려 쏘면 낮게 나간다.
  - **점프 중에 쏜 총알은 전등 높이로 날아가서 전등만 맞히고 적의 머리 위로 지나간다**(사용자 요청).
  - 붙어 선 상대도 맞는다(근접 사격 수정).
- **전등**: 떨어지면 아래 적이 탈락하고, 그 층이 3초 어두워진다.
- **문 세 종류**
  - 빨간 문 = 문서(클리어에 필요)
  - 히든문 = 전등을 떨어뜨리면 영구히 드러남. 들어가면 +1000점, 30초 방탄.
  - 파란 문 = 들어갔다 나오면 봉쇄되어 그 문에서 적이 더 나오지 않음(+200점).
- **방탄**
  - 시간 방탄(히든문, 1800틱)은 몇 발이든 막는다.
  - 아이템 방탄(바닥에서 엎드려 줍기)은 1발을 막는다.
  - 둘 다 있으면 시간 방탄이 먼저 막는다. 깔림과 폭탄은 못 막는다. 죽으면 둘 다 사라진다.
- **복도 폭탄**
  - 걸으면서 점프해서 넘어야 한다. 서 있기·걷기·엎드리기로 26px 안에 들어가면 사망한다.
  - 터지면 사라지고, 재시작할 때 다시 설치된다. 적은 영향을 받지 않는다.
- **목숨과 점수**
  - 목숨은 3개다. 죽으면 마지막으로 탄 엘리베이터 앞에서 다시 시작한다(문서·봉쇄는 유지, 적은 제거).
  - 점수: 문서 500, 적 100, lateBoard 200, 히든문 1000, 봉쇄 200, 남은 초당 10
- **스테이지 데이터 규칙**(`make-stages.mjs`와 테스트가 보장)
  - 자동 엘리베이터 없이도 모든 층에 갈 수 있다.
  - 파란 문은 문서 층이나 서는 통로 옆에 두지 않는다.
  - 히든문은 전등이 있는 층에 둔다.
  - 아이템과 폭탄은 통로 칸이나 호출 범위, 차에서 내리는 자리에 두지 않는다.

## 7. 이번 담당 기간에 한 일 (시간순)

1. **2라운드 로직**
   - 적 생성 편중 해결(휴대폰 피드백)
   - 적 변종
   - 스테이지 2~10과 난이도 곡선, 클리어하면 다음 스테이지
   - 버그 2개 수정: 홀수 fireCooldown이면 적이 영원히 안 쏨, 붙어 서면 서로 못 맞힘
2. **3라운드**(설계와 계획 문서는 `docs/superpowers/specs|plans/2026-11-27-round3-*`)
   - 점프 사격 높이
   - 방탄
   - 히든문
   - 바닥 아이템
   - 파란 문 봉쇄
   - 호출 화살표: 처음에는 벽에 그렸는데 플레이어 몸에 가려서 문틀로 옮김
   - 자동 엘리베이터 대기 해소: 통로 범위 연장
3. **복도 폭탄**("게임이 너무 쉽다"는 피드백): 모든 스테이지에 넣음. stage01 2개, 2~4 3개, 5~7 4개, 8~10 5개.
4. 위 단계마다 APK를 다시 빌드해 휴대폰에 설치했다(마지막: 폭탄 포함, 앱 오류 없음).

## 8. 측정값

**봇 클리어율**(30판 중 클리어 수, 폭탄 포함 최신, 봇은 폭탄을 정확히 넘음)

| 스테이지 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| 클리어 | 30 | 30 | 30 | 26 | 29 | 29 | 19 | 25 | 20 | 16 |

- 봇은 폭탄 점프 타이밍이 완벽해서, 폭탄 때문에 어려워진 정도는 이 숫자에 안 나온다. **사람의 체감이 기준이다.**
- `FEATURES=1`(아이템 줍기·봉쇄)이면 4·7·8·9스테이지가 +2~4판 늘어난다. 봇은 히든문을 찾지 않는다.
- 3스테이지 클리어 시간은 통로 연장 뒤 87초에서 34초로 줄었다.
- 자동 엘리베이터: 연장 전에는 2·3·5·7·8·10스테이지에서 대부분의 층이 자동 차 없이는 갈 수 없었다(최악 대기 25~38초). 지금은 모든 스테이지가 "없음"이다(`autowait.mjs`).

## 9. 사용자 확인 대기 (다음 담당이 먼저 받을 것)

APK는 휴대폰에 설치되어 있다. 사용자에게 아래 항목의 피드백을 받아 조정한다.

1. 폭탄 넘기 타이밍과 난이도 체감. 너무 어렵거나 쉬우면 개수(make-stages와 stage01)나 판정 폭 `BOMB_HALF_W 26`·`BOMB_CLEAR_PX 40`을 바꾼다.
2. **점프 사격이 적을 못 맞히는 규칙**이 괜찮은지. 바꾸려면 `combat.js`의 `b.owner === 'player' && !b.up` 조건을 바꾼다.
3. 히든문 찾기(2스테이지 11층), 방탄 HUD와 깜박임, 아이템 줍기(▼), 파란 문 봉쇄, 호출 화살표가 잘 보이는지
4. 5·7스테이지 시작층에서 이제 수동·화물로 바로 내려갈 수 있는지, 2~10스테이지 난이도 곡선
5. 상태바 숨김이 실제로 보이는지

## 10. 남은 일 (우선순위 순)

1. 위 9절의 피드백 반영
2. 진행 저장과 스테이지 선택 화면. 지금은 앱을 다시 열면 stage01부터 시작한다(`?stage=`로만 선택 가능). 무료·잠금 표시는 5차 구매와 함께.
3. 쉬운 모드(엘리베이터 안에서 층 번호를 탭하면 자동 이동). 사용자 요청으로 보류 중이다.
4. 2차 마무리: 태블릿 실기 확인과 실기 체크리스트(터치 지연, 60fps, safe-area 값, 백그라운드 일시정지, 기울기 권한, 블루투스 게임패드)
5. 3차 소리, 4차 고스트 레이스·데일리 챌린지, 5차 다국어·구매·스토어(CLAUDE.md "남은 일" 참고)

## 11. 알아 두면 시간을 아끼는 것

- **렌더 테스트의 색 겹침**: 렌더 테스트는 "그 색으로 그린 호출이 있는가"로 확인한다. 그래서 새 색이 기존 색과 값이 같으면 잘못 통과하거나 실패한다. 이번에 실제로 세 번 겪었다(light 화살표 = 호출 램프 색, dark 폭탄 불 = 빨간 문 색, 파란 문 = 플로피 색). **새 테마 색은 기존 값과 겹치지 않게** 정한다.
- **▼ 충돌**: 수동·화물 통로 문에서 115px(문 60px + 통로 반폭) 안에서는 ▼가 호출이다. 엎드리기를 쓰는 테스트는 플레이어를 그 범위 밖에 두어야 한다(mini 픽스처라면 x=300).
- **CRLF**: 커밋할 때 "LF will be replaced by CRLF" 경고가 나오는데 무시해도 된다. 파이썬으로 여러 줄을 치환할 때는 `\r\n`을 `\n`으로 바꾼 뒤 비교한다.
- **화면 확인 방법**
  - 앱의 브라우저 창은 숨겨져 있거나 크기가 이상할 때가 많다. 화면 확인은 `tools/stills.mjs`(Playwright, 1080×1920 결정론 렌더)로 하는 편이 정확하다.
  - 개발 서버가 이미 5178에서 돌고 있을 수 있다(vite 잠금 오류가 나면 이미 떠 있는 것).
  - `D:\.claude\launch.json`에 `elevator-spy` 실행 설정을 추가해 두었다.
- **git worktree를 만들지 말 것**: 이전 커밋으로 측정하려고 worktree를 만들었더니 node_modules 경로가 너무 길어 지워지지 않았다. `cmd /c "rmdir /s /q \\?\경로"`로 겨우 지웠다.
- **스테이지 재생성**: `make-stages.mjs`의 규칙을 바꾸면 rng 소비 순서가 바뀌어 파란 문 위치 등도 달라질 수 있다. 다시 만든 뒤에는 `npm test`와 `botrate`를 다시 돌린다.
- **봇의 역할**: 녹화와 클리어율 측정용이다. 봇이 모르는 새 기능이 생기면 측정이 왜곡될 수 있다. 봇이 막히면 원인이 게임 버그인 경우가 있었다(쿨다운, 근접 사격). 그러니 봇 문제부터 의심하지 말고 로그로 확인한다.
