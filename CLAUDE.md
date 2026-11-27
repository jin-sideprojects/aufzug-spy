# Stickman Elevator Spy — Claude 인수인계 (2026-11-27 기준)

졸라맨 비밀요원이 엘리베이터를 직접 운전하며 문서를 모아 탈출하는 9:16 Android용 액션 게임(웹 기술 + 나중에 Capacitor). 사용자는 **한국어**로 소통한다. 기획서(진실의 원천): `docs/superpowers/specs/2026-11-27-stickman-elevator-spy-design.md`. 1차 구현 계획: `docs/superpowers/plans/2026-11-27-stickman-elevator-core.md`.

## 현재 상태
- **1차 계획(Task 1~10) 완료** + 최종 리뷰 수정 + 2라운드 요청(적 엘리베이터 탑승 등) + 스테이지별 난이도.
- 테스트 **380개 통과**(`npm test`). 고스트 대비 결정론 정리, 재시작 위치 검사, safe-area 배치, Capacitor Android 디버그 APK까지 완료.
- 원격: `https://github.com/jin-sideprojects/aufzug-spy` (main). **이 저장소는 커밋 후 푸시까지 해도 된다(사용자 허락). 강제 푸시·이력 변경은 금지.**
- 1스테이지 길이는 그대로 둔다. 사람 한 판 클리어는 1분 남짓(여러 판 합쳐 7분 플레이).

## 실행·테스트·녹화
```bash
npm i                     # 처음 한 번
npm run dev               # http://localhost:5178 (vite.config.js에서 포트 고정)
npm test                  # vitest 전체
npx vite build            # dist/
node tools/botrun.mjs stage01 1,2,3          # 봇이 헤드리스로 플레이(시드별 결과). DIFFICULTY='"standard"' 로 난이도 덮어쓰기
node tools/botrate.mjs [stage01,stage02] [30]  # 스테이지별 봇 클리어율(DEATHS=1이면 죽은 층 분포). 인자 없으면 10스테이지 전부
node tools/make-stages.mjs                    # stage02~10 다시 생성(통로 배치는 파일 안에 손으로, 문·전등 칸은 시드 고정). stage01은 안 건드림
node tools/record.mjs --query "stage=stage01&bot=1&seed=6" --out out/clear.mp4 --max 400   # 봇 클리어 영상(30fps, 1080×1920)
node tools/record.mjs                         # 6층 시제품 데모(stage=proto)
node tools/stills.mjs                         # 테마·호출·어두운 층·전투 스틸 → out/stills/
```
- URL 옵션: `?stage=stage01~stage10|proto` `?seed=N` `?theme=dark|light` `?play=1`(타이틀 건너뜀) `?tune=1`(엘리베이터 손맛 조정 패널) `?preview=1`(졸라맨 동작 미리보기) `?record=1[&bot=1]`.
- 조작 배치: 설정 > Move pad Left/Right(저장). Right면 이동 패드 오른쪽, 쏘기·점프 왼쪽(거울).
- 키보드: 화살표, Space 점프, X 쏘기, Shift 달리기, T 테마 전환, S 설정(타이틀에서), R 다시 시작, Esc 뒤로.
- 녹화·스틸 도구는 **스튜디오의 Playwright를 읽기 전용으로 import**하고 ffmpeg는 `C:\Users\hissh\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe`(환경변수 `FFMPEG`로 바꿀 수 있음). 개발 서버가 떠 있어야 한다. `out/`은 git 제외.
- 앱의 브라우저 창이 숨겨져 있으면 requestAnimationFrame이 느려져서 실시간 확인이 어렵다 → 녹화·스틸 도구(결정론 재생)로 확인한다.

## 폴더 구조
```
src/sim/        결정론 시뮬레이션(60Hz 고정 단계): constants, rng, input(BTN 비트), building, world(step/worldHash),
                elevator, player, enemy, combat(총알·깔림·전등·목숨), docs(빨간 문·탈출), score, difficulty
src/render/     theme.js(모든 색), view.js(빌딩·HUD·장면 화면), stickman.js(스튜디오 리그 어댑터), shatter.js(회색 블록)
src/input/      keyboard, touch, gamepad, tilt, viewport(레터박스), layout(버튼 배치)
src/game/       loop(누적기·일시정지), scenes(title/settings/play/clear/fail), pointerRouter, settings(localStorage), settingsScreen, stages(스테이지+난이도 로더)
src/dev/        preview, tune(조정 패널), demo(시제품 데모 정책), bot(스크립트 플레이어)
src/i18n/en.json  화면 글자 전부
stages/         stage01~10.json(캠페인), proto.json(6층 시제품, standard), difficulty.json(easy/normal/standard/hard/elite 프리셋)
vendor/growkaz/ 스튜디오 엔진 복사본(원본과 바이트 동일, README에 출처·stat)
tests/          src와 같은 구조 + fixtures/mini.json(3층 테스트 스테이지) + helpers/fakeCtx.js(캔버스 호출 기록)
tools/          botrun, botrate, make-stages, record, stills, stopmeasure, make-icons, android-build
```

## 반드시 지킬 규칙
- 스튜디오 `D:\3d-video-studio\growkaz-stickman-studio`는 **읽기만**. 확정 결과물(MBTI 31편, `out_all/`, `out_shorts/`) 절대 수정 금지. vendor 파일도 고치지 말고 `src/render/stickman.js` 어댑터에서 처리.
- `src/sim/` 안에서 `Math.random`, `Date.now`, `performance.now` 금지(테스트가 검사). 모든 게임 규칙 변경은 `step(world, cmd)` 안에서만. 난수는 `world.rng`.
- **색은 `src/render/theme.js`에만**(dark 기본=밤 네온, light=낮 pop). 스테이지 테마 6종(office/hotel/broadcast/bank/lab/hq)은 `STAGE_PALETTES`가 벽·몰딩·소품·야경 색만 덮어쓴다(문·적·총알·출구·어둠 색은 그대로). 스테이지 파일 `"theme"`로 고르고 `?stagetheme=`로 미리보기. 소품·창밖 야경(시차 스크롤)은 `src/render/scenery.js`. 테마 스틸: `node tools/stills.mjs --themes`. 그리기 코드에 색 값 직접 쓰면 테스트 실패.
- **화면 글자는 `src/i18n/en.json` 키로만**(다국어는 5차).
- 탈락 연출은 회색 → 블록 흩어짐. 피 표현, 원작(Taito Elevator Action) 이름·그래픽·소리 금지.
- TDD: 테스트를 먼저 쓰고 실패를 확인한 뒤 구현. 사용자 확인 지점에서는 보고하고 멈춘다.
- Windows: Git Bash는 `/d/...`, Node ESM 동적 import는 `file:///D:/...`. 저장소는 LF로 저장되지만 작업 사본이 CRLF가 될 수 있어 여러 줄 문자열 치환 전에 줄 끝을 확인.

## 주요 결정(이유는 커밋 메시지에)
- 결정론(고스트 대비): 점프 높이는 포물선 산술(삼각함수 금지, 테스트가 검사). 엘리베이터 조정값은 `createWorld` 때 `world.tuning`으로 복사·고정되어 해시에 포함(?tune=1 슬라이더는 개발용으로 현재 월드에 다시 고정). 회색 블록 색은 `theme.dead.blocks`.
- 엘리베이터: ▲▼ 누르는 만큼 운전, 떼면 제동(ELEV_BRAKE 30, ≤5틱). **짧게 탭(≤12틱=0.2초, TAP_TICKS)하면 정확히 한 층**(연속 탭은 층이 더해짐, 탭 이동 중 길게 누르면 손 운전). **멈춤 보조(STOP_ASSIST 0.35)**: 뗐을 때 자연 정지점에서 가장 가까운 층이 0.35층 안이면 그 층에 정확히 선다(지나쳤으면 제동 후 천천히 되돌아옴). 휴대폰 실기에서 '한 번에 맞추기 어렵다'는 피드백으로 바꿈 — 첫 시도 성공률(손 오차 ±0.35층): 이전 43~49% → 95~96%, 탭 100% (`node tools/stopmeasure.mjs`). 너무 쉬우면 ?tune=1의 보조 후보(0.2/0.35/0.5)로 비교. 허용 오차 0.06층 밖이면 층 사이에 서고 문이 안 열림. 조정값은 `TUNING`(?tune=1).
- 자동 엘리베이터는 모든 층에 1.5초 정차, 끝에서 방향 전환. 그 안에서 ▼는 엎드리기.
- 빈 일반/화물 엘리베이터 호출: 통로 앞에서 ▲▼, 0.8층/초(화물 절반), 운행 범위 밖·통로 안·적 탑승 중이면 거절(빨간 램프). 닫히는 중인 빈 차 문은 ▲로 다시 열림. 호출된 차는 3초 뒤 문 닫고 대기.
- 탈 때 누른 ◀▶는 한 번 떼야 내림. lateBoard(닫히는 마지막 25%)는 같은 차·같은 층 재탑승이면 없음.
- 깔림: 플레이어는 위에서 내려오는 차에만 깔리고 올라오는 차는 가까운 복도로 밀어냄. 적은 양쪽 다 깔림.
- 엘리베이터 안의 적이 어떤 이유로 죽어도 탑승 표시와 적의 이동 목적지가 풀린다. 서 있던 차는 문이 열린 채 남고, 움직이던 차는 가장 가까운 층에 서서 문을 연다(아무도 운전하지 않는 차는 멈춤 보조 거리 제한 없음).
- 적: 파란 문에서 등장, 조준 자세로 높게(엎드려 피함)/낮게(점프로 피함) 예고 후 발사. 빈 차를 타고 플레이어 층으로 오며, 문이 열리면 바로 내려 조준. 문이 열린 차 안으로는 총알이 들어감.
- 전등: 점프 중에 쏜 총알만 맞힘. 떨어지면 아래 적 탈락, 그 층 3초 어두움(dark 테마에서는 실루엣과 총구 불빛만).
- 목숨 3, 죽으면 마지막으로 탄 엘리베이터 앞(들어온 쪽, 화면 밖이거나 다른 통로 칸이면 반대쪽, 둘 다 안 되면 이전 체크포인트)에서 재시작(문서 유지, 적 제거). 시간(300초)은 보너스용, 시간 초과로 지지 않음. 점수: 문서 500, 적 100, lateBoard 200, 남은 초당 10.
- 화면 배치: 논리 1080×1920을 safe-area(`env(safe-area-inset-*)`, index.html의 #safe-probe로 읽음) 안쪽에 레터박스로 맞춘다. 실기에서 inset 값 확인 필요.
- 난이도는 스테이지별(`stages/difficulty.json`), 곡선 easy(1·2) → normal(3·4) → standard(5·6) → hard(7·8) → elite(9·10). 적 수·생성 간격·조준 시간·쿨다운·속도·변종 비율로 올라간다. `variants`는 standard에서 상속되지 않는다(easy=stage01은 변종 없음, 예전 리플레이 그대로).
- **캠페인 10스테이지**(스펙 5.1): 테마 office·office·hotel·hotel·broadcast·broadcast·bank·bank·lab·hq, 15→20층, 통로 3→4개, 화물은 3스테이지부터, 문서 5→7개, `"free": true`는 1~3. 층 구성은 `tools/make-stages.mjs`(통로는 손으로, 문·전등 칸은 시드 rng) — 규칙: 파란 문은 문서 층에 두지 않고, 그 층에 서는 통로 바로 옆 칸에도 두지 않음(봇 사망이 몰리던 자리). 아래층을 자동 엘리베이터 하나만 잇게 하면 기다리다 많이 죽어서 7·9는 자동을 가운데로 옮김.
- **봇 클리어율**(30시드, `node tools/botrate.mjs`): 1~10 = 100/100/100/87/100/97/73/90/67/57%. 대체로 내려가지만 4<5·6, 7<8로 튐. 봇은 사람과 다르니 실기 느낌으로 다시 조정할 것(통로 배치 또는 프리셋).
- 클리어 화면에서 넘기면 다음 스테이지로 바로 간다(scene clear → play, 건물 테마도 바뀜). 진행 저장은 아직 없음(앱을 다시 열면 stage01부터, `?stage=`로 선택).
- **적 생성 분산**(휴대폰 피드백 '특정 층에서 쉴 새 없이 나옴'): 문 하나는 쓰면 10초 쉼(DOOR_SPAWN_COOLDOWN), 직전 문은 다시 안 씀(파란 문이 하나뿐이면 예외), 밖에 살아 있는 적이 있는 층·플레이어 270px 안의 문은 제외, ±3층 문 우선 → 없으면 아무 문 → 없으면 그 차례 건너뜀.
- **적 변종**: `difficulty.variants = { fast, shield }`(생성마다 world.rng로, 변종 설정이 없으면 rng를 안 씀). 빠른 요원: 걷기 ×1.5, 조준 ×0.75. 방패 요원: 걷기 ×0.7, 앞에서 오는 플레이어 총알을 막음(shieldBlock 이벤트, 불꽃) — 조준·발사 중에는 방패를 등에 메서 맞음. 뒤에서 쏘기·점프킥·깔림·전등은 통함.
- 총알: 쏜 사람과 총구 사이(40px)에 붙어 선 상대도 첫 틱에 맞는다(전에는 서로 못 맞혀서 영원히 대치). 새 적의 첫 쿨다운은 정수(홀수 fireCooldown에서 -0.5로 멈춰 영원히 안 쏘던 버그).

## 그래픽 구성(렌더 전용, `src/sim` 무관)
- `src/render/fx.js`: 틱마다 `world.events`를 읽어 총알 궤적·전등 불꽃·먼지·문서 반짝임·점수 팝업·약한 화면 흔들림(최대 10px). main.js가 `fx.ingest(world)`/`fx.update(dt)`/`fx.draw`.
- 엘리베이터: 도르래(통로 위), 케이블, 차 천장 불빛, 층 표시등(현재 층 숫자+정렬 램프), 호출 패널.
- 졸라맨: 문 들어가기/나오기 페이드, 쓰러짐(rig의 fall 자세 → 회색 → 블록). 적 변종은 `e.variant`가 'fast'(보라 양복)·'shield'(방패)일 때 그려짐. 방패는 `shieldUp(e)`이면 앞, 조준·발사 중이면 등 뒤. 방패에 막힌 총알은 fx 불꽃.
- 빨간 문 = 플로피 디스크 아이콘. 타이틀에 주인공+플로피, clear 화면에 주차장 탈출 차 장면(`drawScene(..., ms)`).

## 미뤄 둔 문제
- 실제 게임패드·기울기 센서 미검증(이 PC의 브라우저는 센서 권한 "denied", 설정 화면에 안내 표시).
- 터치 RUN 버튼 없음(스펙상 달리기는 기울기로만). 틱 사이 보간 없음(120Hz 화면에서 약간 끊김 가능).

## Android (2차 진행 중, 계획: docs/superpowers/plans/2026-11-27-android-packaging.md)
- Capacitor 8.6.3, appId `com.jinsideprojects.aufzugspy`, webDir `dist`, `android/` 생성됨, 세로 고정.
- **빌드용 SDK: `D:AndroidSdk`**(platforms 36·37.0, build-tools 35·36·37, cmdline-tools). `android/local.properties`(git 제외)는 `sdk.dir=D:/Android/Sdk` — 역슬래시 하나면 이스케이프돼서 빌드가 깨진다.
- **JDK 21 필요**(Capacitor 8): `D:AndroidJdk	emurin-21jdk-21.0.12.1+1`. PATH의 Java 17로는 안 됨.
- 빌드: `powershell -File tools/android-build.ps1`(이 셸에만 JAVA_HOME/ANDROID_HOME 설정) → `android/app/build/outputs/apk/debug/app-debug.apk`(약 4.2MB, 디버그 서명). 웹 코드를 바꾸면 `npm run build && npx cap sync android` 후 다시 빌드.
- 기기 연결용 adb: `C:Usershissh.bubblewrapandroid_sdkplatform-toolsadb.exe`(무선 디버깅). Bubblewrap SDK는 platforms 36 / build-tools 35.0.0·36.1.0도 있음.
- Android Studio는 설치돼 있지만 그 설정의 SDK 경로(`%LOCALAPPDATA%AndroidSdk`)는 비어 있음 → Studio에서 열 때 Settings > Android SDK 위치를 `D:AndroidSdk`로 지정.
- 2026-11-27: 탭 이동·멈춤 보조·조작 배치가 들어간 APK를 다시 설치(logcat 앱 오류 없음, `libmigui.so` 메시지는 MIUI 시스템 것).
- 2026-11-27: 디버그 APK를 Redmi Note 9S 휴대폰(adb 38cb7631, 무선 디버깅)에 설치·실행 확인 — 타이틀 화면 정상, 앱 프로세스 logcat에 E/F 없음(MIUI 자체 System.err 경고만). 태블릿은 아직.
- 전체 화면: `MainActivity`가 상태바·내비게이션 바를 숨김(가장자리 스와이프로 잠깐 표시). 앱 아이콘·시작 화면은 게임 리그로 그려 생성: `node tools/make-icons.mjs`(개발 서버 필요) → `android/app/src/main/res`의 mipmap·splash 교체.
- 2026-11-27: 그래픽 완성판 APK를 휴대폰에 설치·실행(앱 로그 오류 없음). 실기 화면 확인은 사용자 몫.
- 2026-11-27: 적 생성 분산·변종·스테이지 2~10이 들어간 APK(약 5.4MB)를 휴대폰에 설치·실행 — 타이틀에 STAGE 1 표시, 앱 로그 오류 없음(libmigui.so는 MIUI 것). 플레이 느낌 확인은 사용자 몫.
- 아직 안 한 것: 태블릿 설치·실행, 상태바 숨김(전체 화면), 실기 체크리스트(계획 Task 5).

## 할 일 목록(아직 만들지 않음) — 로직 작업, 다른 에이전트 담당
- ~~적 생성 편중~~, ~~스테이지 2~10~~, ~~적 변종~~ — 2026-11-27 완료(위 '주요 결정').
- **진행 저장·스테이지 선택 화면**: 지금은 클리어하면 다음 스테이지로 이어질 뿐, 앱을 닫으면 처음부터. 무료(1~3)/잠금 표시는 5차 구매와 같이.
- **쉬운 모드(층 번호 탭 이동)**: 엘리베이터 안에서 층 번호를 탭하면 그 층으로 자동 이동. 사용자 요청으로 보류.

## 다음 할 일 (2026-11-27 정리, 로직 작업 반영)

### 지금까지 한 것
- 1차 계획(Task 1~10) 완료: 결정론 시뮬레이션, 엘리베이터(운전·자동·화물·호출), 플레이어, 적(엘리베이터 탑승 포함), 총·점프킥·깔림·전등, 문서·탈출, 목숨·점수·장면, 게임패드·기울기·설정.
- 최종 리뷰 수정 + 2라운드 요청: 적 엘리베이터 탑승, 깔림 규칙(플레이어는 내려오는 차에만), lateBoard 1회, 문 다시 열기, 스테이지별 난이도(stage01=easy, 봇 클리어 80%).
- 고스트 대비 결정론 정리(포물선 점프, world.tuning 고정, 블록 색 테마화), 재시작 위치 검사, safe-area 배치.
- 2차(진행 중): Capacitor 8 Android 프로젝트, 디버그 APK, 전체 화면, 앱 아이콘·시작 화면.
- 휴대폰 피드백 반영: 짧게 탭=한 층, 가장 가까운 층 멈춤 보조(첫 시도 성공률 43~49% → 95~96%), 조작 좌우 배치 설정, 엘리베이터 안에서 죽은 적이 차를 막던 버그 수정.
- 그래픽: 스테이지 테마 6종(+창밖 야경 시차), 엘리베이터 디테일, 문 들어가기·쓰러짐 연출, 적 변종 그림(sim 변종 대기), 효과(fx.js), 플로피 문서 아이콘, 탈출 차 장면.
- 로직: 적 생성 분산, 적 변종(빠른·방패), 스테이지 2~10 + 난이도 곡선 + 클리어 후 다음 스테이지, 근접 사격·쿨다운 버그 수정, 봇 개선(방패 대응·주차된 차 열고 지나가기).
- 테스트 380개 통과. 원격 jin-sideprojects/aufzug-spy main에 모두 푸시됨.

### 휴대폰(Redmi Note 9S, adb 38cb7631)에서 확인한 느낌 (사용자 피드백)
- 처음: 엘리베이터를 한 번에 층에 맞추기 어려웠다 → 탭 이동·멈춤 보조로 수정함.
- 적이 특정 층에서만 쉴 새 없이 나온다 → 생성 분산으로 수정함(휴대폰에서 다시 확인 필요).
- 엘리베이터 안에서 적이 죽으면 그 차를 탈 수 없었다 → 수정함.
- 그래픽 완성판까지 설치 후 사용자 평가: "현재까지 모두 좋아."
- 1스테이지 한 판은 사람 기준 1분 남짓(여러 판 합쳐 7분). 길이는 그대로 둔다.

### 남은 일 (우선순위 순)
1. **휴대폰에서 새 로직 확인**: APK 다시 빌드·설치(`npm run build && npx cap sync android` → `tools/android-build.ps1`) 후 적 생성 분산, 2~10스테이지 난이도 느낌, 방패 요원 대응이 이해되는지. 느낌에 따라 프리셋·통로 배치 재조정. 그다음 진행 저장/스테이지 선택, 쉬운 모드(층 번호 탭 이동, 보류 중).
2. **2차 마무리**: 태블릿 실기(무선 디버깅 연결 → `adb install -r` → 실행·logcat). 실기 체크리스트: 터치 지연·멀티터치, 60fps 유지(긴 플레이), safe-area 실제 값과 버튼 위치, 상태바 숨김 확인, 백그라운드 복귀 시 일시정지, 기울기 권한(WebView), 블루투스 게임패드.
3. **3차**: 소리(스튜디오 `audio/`로 효과음·BGM 생성: 엘리베이터 띵, 문, 발소리, 총, 블록 흩어짐, 문서 획득, 탈출 차).
4. **4차**: 고스트 레이스(시드+입력 기록, 게임 버전 포함), 데일리 챌린지(Play 게임즈 순위표).
5. **5차**: 다국어(기기 언어 자동, en.json 외 언어 표), 일회 구매·복원, 릴리스 서명, 스토어 등록 준비(사용자 계정 작업은 사용자가).
