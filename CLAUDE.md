# Stickman Elevator Spy — Claude 인수인계 (2026-11-27 기준)

**다음 담당 에이전트는 `docs/HANDOVER.md`(업무 인수인계서, 2026-11-27)부터 읽는다.**

졸라맨 비밀요원이 엘리베이터를 직접 운전하며 문서를 모아 탈출하는 9:16 Android용 액션 게임(웹 기술 + 나중에 Capacitor). 사용자는 **한국어**로 소통한다. 기획서(진실의 원천): `docs/superpowers/specs/2026-11-27-stickman-elevator-spy-design.md`. 1차 구현 계획: `docs/superpowers/plans/2026-11-27-stickman-elevator-core.md`.

## 현재 상태
- **1차 계획(Task 1~10) 완료** + 최종 리뷰 수정 + 2라운드 요청(적 엘리베이터 탑승 등) + 스테이지별 난이도 + 캠페인 10스테이지 + **3라운드**(설계 `docs/superpowers/specs/2026-11-27-round3-features-design.md`, 계획 `docs/superpowers/plans/2026-11-27-round3-features.md`).
- 테스트 **666개 통과**(`npm test`, 2026-11-28 인트로 컷신 추가 후). 고스트 대비 결정론 정리, 재시작 위치 검사, safe-area 배치, Capacitor Android 디버그 APK까지 완료.
- 원격: `https://github.com/jin-sideprojects/aufzug-spy` (main). **이 저장소는 커밋 후 푸시까지 해도 된다(사용자 허락). 강제 푸시·이력 변경은 금지.**
- 1스테이지 길이는 그대로 둔다. 사람 한 판 클리어는 1분 남짓(여러 판 합쳐 7분 플레이).

## 실행·테스트·녹화
```bash
npm i                     # 처음 한 번
npm run dev               # http://localhost:5178 (vite.config.js에서 포트 고정)
npm test                  # vitest 전체
npx vite build            # dist/
node tools/botrun.mjs stage01 1,2,3          # 봇이 헤드리스로 플레이(시드별 결과). DIFFICULTY='"standard"' 로 난이도 덮어쓰기
node tools/botrate.mjs [stage01,stage02] [30]  # 스테이지별 봇 클리어율(DEATHS=1이면 죽은 층 분포, FEATURES=1이면 봇이 아이템 줍기·파란 문 봉쇄도 함). 인자 없으면 10스테이지 전부
node tools/autowait.mjs                       # 자동 엘리베이터 없이는 못 가는 층과 최악 대기 시간(스테이지별 표)
node tools/make-stages.mjs                    # stage02~10 다시 생성(통로 배치는 파일 안에 손으로, 문·전등 칸은 시드 고정). stage01은 안 건드림
node tools/record.mjs --query "stage=stage01&bot=1&seed=6" --out out/clear.mp4 --max 400   # 봇 클리어 영상(30fps, 1080×1920)
node tools/record.mjs                         # 6층 시제품 데모(stage=proto)
node tools/stills.mjs                         # 테마·호출·어두운 층·전투 스틸 → out/stills/
node tools/stills.mjs --intro [--mode light]  # 인트로 컷신 장면별 스틸 + 타이틀("Watch intro") → out/stills/intro_*.png
node tools/stills.mjs --round3 [--only a,b]   # 3라운드 기능 스틸(점프 사격, 히든문, 방탄 HUD, 봉쇄 문, 호출 화살표, 아이템, 폭탄 넘기·폭탄 사망) dark/light → out/stills/r3_*.png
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
  - **2026-11-27 사용자 규칙으로 바뀜: 차는 층 사이에 서지 않는다.** ▲▼를 떼면 제동이 끝날 지점 이상의 *앞쪽* 다음 층(급행은 다음 정차 층)까지 자동으로 가서 서고 연다(지나온 층으로 되돌아가지 않음). 아무도 운전하지 않고 층 사이에 멈춘 차는 가까운 층으로 간다. 그래서 위 '멈춤 보조 0.35·층 사이에 섬' 설명은 더 이상 맞지 않고, `TUNING.STOP_ASSIST`는 옛 리플레이용으로만 남아 있다(결정에 안 쓰임).
- 자동 엘리베이터는 모든 층에 1.5초 정차, 끝에서 방향 전환. 그 안에서 ▼는 엎드리기.
- 빈 일반/화물 엘리베이터 호출: 통로 앞에서 ▲▼, 0.8층/초(화물 절반), 운행 범위 밖·통로 안·적 탑승 중이면 거절(빨간 램프). 닫히는 중인 빈 차 문은 ▲로 다시 열림. 호출된 차는 3초 뒤 문 닫고 대기.
- 탈 때 누른 ◀▶는 한 번 떼야 내림. lateBoard(닫히는 마지막 25%)는 같은 차·같은 층 재탑승이면 없음.
- 깔림: 플레이어와 적 모두 **위에서 내려오는 차에만** 깔리고, 올라오는 차는 가까운 복도로 밀어낸다(적은 enemyPushed). 손을 뗀 차가 다음 층까지 자동으로 내려가는 동안 아래 통로에 있는 적도 깔린다. (2026-11-27 전에는 적이 올라오는 차에도 깔렸음)
- 엘리베이터 안의 적이 어떤 이유로 죽어도 탑승 표시와 적의 이동 목적지가 풀린다. 서 있던 차는 문이 열린 채 남고, 움직이던 차는 가장 가까운 층에 서서 문을 연다(아무도 운전하지 않는 차는 멈춤 보조 거리 제한 없음).
- 적: 파란 문에서 등장, 조준 자세로 높게(엎드려 피함)/낮게(점프로 피함) 예고 후 발사. 빈 차를 타고 플레이어 층으로 오며, 문이 열리면 바로 내려 조준. 문이 열린 차 안으로는 총알이 들어감.
- 전등: 점프 중에 쏜 총알만 맞힘. 떨어지면 아래 적 탈락, 그 층 3초 어두움(dark 테마에서는 실루엣과 총구 불빛만).
- 목숨 3, 죽으면 마지막으로 탄 엘리베이터 앞(들어온 쪽, 화면 밖이거나 다른 통로 칸이면 반대쪽, 둘 다 안 되면 이전 체크포인트)에서 재시작(문서 유지, 적 제거). 시간(300초)은 보너스용, 시간 초과로 지지 않음. 점수: 문서 500, 적 100, lateBoard 200, 히든문 1000, 파란 문 봉쇄 200, 남은 초당 10.
- 화면 배치: 논리 1080×1920을 safe-area(`env(safe-area-inset-*)`, index.html의 #safe-probe로 읽음) 안쪽에 레터박스로 맞춘다. 실기에서 inset 값 확인 필요.
- 난이도는 스테이지별(`stages/difficulty.json`), 곡선 easy(1·2) → normal(3·4) → standard(5·6) → hard(7·8) → elite(9·10). 적 수·생성 간격·조준 시간·쿨다운·속도·변종 비율로 올라간다. `variants`는 standard에서 상속되지 않는다(easy=stage01은 변종 없음, 예전 리플레이 그대로).
- **캠페인 10스테이지**(스펙 5.1): 테마 office·office·hotel·hotel·broadcast·broadcast·bank·bank·lab·hq, 15→20층, 통로 3→4개, 화물은 3스테이지부터, 문서 5→7개, `"free": true`는 1~3. 층 구성은 `tools/make-stages.mjs`(통로는 손으로, 문·전등 칸은 시드 rng) — 규칙: 파란 문은 문서 층에 두지 않고, 그 층에 서는 통로 바로 옆 칸에도 두지 않음(봇 사망이 몰리던 자리). 아래층을 자동 엘리베이터 하나만 잇게 하면 기다리다 많이 죽어서 7·9는 자동을 가운데로 옮김.
- **봇 클리어율**(30시드, `node tools/botrate.mjs`, 3라운드 후): 1~10 = 100/100/100/87/93/97/63/83/67/53%(봇 그대로). FEATURES=1(아이템 줍기·봉쇄) = 100/100/100/100/93/97/70/97/73/50%. 대체로 내려가지만 튀는 곳이 있음. 봇은 사람과 다르니 실기 느낌으로 다시 조정할 것(통로 배치 또는 프리셋).
- **자동 엘리베이터는 지름길일 뿐**(3라운드): `autowait.mjs`로 재 보니 2·3·5·7·8·10스테이지는 자동 차 없이는 대부분의 층에 못 갔다(최악 대기 25~38초, 문-문 36~58초. 5·7은 시작층에 자동만 섬). 수동·화물 범위를 늘려 모든 스테이지에서 "자동 없이 못 가는 층 0"(테스트가 검사). stage01은 원래 해당 없음.
- **점프 사격 높이**(3라운드, 사용자 요청): 점프 중에 쏜 총알은 전등 높이(BULLET_H.up 0.78층 ≈ 250px)로 날아간다. 전등은 맞히지만 **서 있는 적의 머리 위로 지나가서 적은 못 맞힌다**(적은 서서/엎드려 쏴야 함).
- **방탄**(3라운드): `player.armorT`(히든문, 1800틱=30초, 몇 발이든 막음, 마지막 5초 깜박임)와 `player.armorItem`(바닥 아이템, 1발 막고 사라짐, 시간 제한 없음). 맞을 총알만 막음(피한 총알은 소모 없음), 시간 방탄이 먼저, 깔림은 못 막음, 죽으면 둘 다 사라짐. HUD 둘째 줄 가운데 `ARMOR n`·방패 아이콘, 캐릭터 빛 테두리·가슴 방패.
- **히든문**(3라운드): 문 종류 `"hidden"`, 그 층에 전등이 있어야 함(검증). 그 층 전등이 떨어지면 영구히 드러남(hiddenReveal). ▲로 들어가면 +1000, 30초 방탄. 문서·클리어 조건 아님. dark 테마는 어두운 층 위에 금색 테두리·별, light 테마는 어두운 띠 위로 테두리만 다시 그림. stage02~10에 1개씩(stage01 없음).
- **바닥 아이템**(3라운드): `src/sim/items.js`의 `ITEM_KINDS`(canPick/apply) 표 + 그림 `ITEM_ICONS`(view.js)에 한 줄씩이면 새 종류 추가. 스테이지 파일 `items: [{floor, col, kind}]`. 검증: 통로 칸과 수동·화물 호출 범위(문에서 60px, 그 안에서 ▼는 호출이라 엎드리지 못함) 밖. 엎드려서 40px 안이면 주움, 이미 갖고 있으면 안 주움, 주운 건 재시작해도 안 생김. stage02~05 1개, 06~10 2개. **stage01에는 넣지 않는다**(사용자 결정, 2026-11-27).
- **스테이지 임무**(4라운드, 설계 `docs/superpowers/specs/2026-11-27-round4-missions-transfer-design.md`): `src/sim/missions.js`, 스테이지 파일 `missions`. 종류 seal{count|doors}·hidden·noHit{allow}·time{seconds}. `world.missions`(state pending/done/failed, progress, target; 해시 포함). **출구는 문서 전부 + 달성형(seal·hidden) 달성 + 실패 없음**일 때만 열림(`exitOpen`). 유지형(noHit: 총알 피격(방탄이 막은 것 포함)·폭탄·깔림을 셈 / time: 남은 시간)이 깨지면 그 자리에서 스테이지 실패(missionFailed, 실패 화면에 표시). HUD 바 아래 임무 칩(흰색 진행, 초록 ✓ 달성, 빨강 실패). 배정: 01 없음, 02 봉쇄1, 03 히든, 04 봉쇄2, 05 시간150, 06 히든+지선 문 봉쇄, 07 피격2, 08 봉쇄2+시간120, 09 히든+지선 문 봉쇄, 10 피격2+봉쇄2.
- **급행 통로(정차 층 `stops`)**(4라운드): 통로에 `"stops": [..]`를 주면 그 층에만 서고 나머지는 통과(문·호출·탑승 없음, 통과 층 입구에 가로 창살, 화살표 없음). 멈춤 보조는 가장 가까운 정차 층, 탭은 다음 정차 층, 자동 차도 정차 층만. `shaftStops`/`servesFloor`(building.js)를 봇·도구·테스트가 공용으로 씀. stops가 없으면 예전과 완전히 같음.
- **단일 환승 퍼즐**(4라운드): stage06(급행 B가 4·5층 통과, 화물 지선 K 3~5, 환승 3층), stage09(급행 A가 13·14층 통과, 화물 지선 K 12~14, 환승 12층). 지선 층에 히든문(전등 포함)과 봉쇄 대상 파란 문, 문서는 지선 밖. 테스트: 목표 층은 지선만 섬, 지선은 환승 층 하나에서만 다른 통로와 만남, 시작층 통로로 바로 못 감, 모든 정차 층에서 수동·화물만으로 시작층·출구·문서·목표에 갈 수 있음(복귀 경로). autowait는 여전히 모두 "none".
- 봇은 임무를 목표로 삼음(봉쇄할 문, 히든문, 숨어 있으면 그 층 전등을 60~240px에서 점프 사격). 4라운드 후 봇 클리어율(30판): 30/30/30/28/29/30/19/17/26/14. 07·10은 피격 임무 실패가 대부분, 08은 봉쇄 2개로 길어짐. `botrate`가 실패한 임무 종류를 출력.
- **복도 폭탄**(사용자 요청 '게임이 너무 쉽다'): 스테이지 파일 `bombs: [{floor, col}]`, `src/sim/bombs.js`. 서 있기·걷기·엎드리기·착지로 26px 안에 들어가면 폭발(bombBlast)·사망(cause 'bomb'). 40px 이상 높이로 점프해서 넘어야 함(걸으며 점프하면 여유 있게 넘음, 제자리 점프로는 못 넘음). 방탄으로 못 막음. 터지면 사라지고 재시작 때 모두 다시 설치. 적은 영향 없음. 검증: 통로 칸·서는 통로 옆 칸(차에서 내리는 자리·재시작 자리)·문·출구·시작·아이템 칸 금지. 개수: stage01 2개(13층·4층 4번 칸, 손으로), 2~4 3개, 5~7 4개, 8~10 5개(make-stages, 문서 층의 통로~빨간 문 사이 우선). 그림: 노란 띠 폭탄 + 깜박이는 빨간 불(캄캄한 층에서는 불만). 봇은 50~100px 앞에서 점프해 절대 안 걸림 → 봇 클리어율은 폭탄 전과 같음(폭탄 난이도는 사람의 타이밍).
- **파란 문 봉쇄**(3라운드): 파란 문 앞 ▲ → 빨간 문처럼 30틱 안에 있다가 나오면 `sealed`(+200), 그 문에서는 적이 안 나옴. 적이 나오는 중이거나 이미 봉쇄된 문은 못 들어감. 재시작해도 유지. 모두 봉쇄되면 생성 차례를 건너뜀. 회청색 + X자 철판 + 자물쇠.
- **호출 화살표**(3라운드): 수동·화물 통로가 서는 층마다 문틀(통로 칸 안쪽 가장자리, 손 높이, 호출 패널 아래)에 ▲▼. 평소 은은, 누른 방향 밝게(호출이 살아 있는 동안 또는 30틱), 거절이면 빨강. sim은 `el.press`·`el.call.btn`만 기록(호출 규칙은 그대로). 처음엔 벽에 두었는데 부르는 자리에 선 플레이어 몸에 가려서 문틀로 옮김.
- 클리어 화면에서 넘기면 다음 스테이지로 바로 간다(scene clear → play, 건물 테마도 바뀜). 진행 저장은 아직 없음(앱을 다시 열면 stage01부터, `?stage=`로 선택).
- **적 생성 분산**(휴대폰 피드백 '특정 층에서 쉴 새 없이 나옴'): 문 하나는 쓰면 10초 쉼(DOOR_SPAWN_COOLDOWN), 직전 문은 다시 안 씀(파란 문이 하나뿐이면 예외), 밖에 살아 있는 적이 있는 층·플레이어 270px 안의 문은 제외, ±3층 문 우선 → 없으면 아무 문 → 없으면 그 차례 건너뜀.
- **적 변종**: `difficulty.variants = { fast, shield }`(생성마다 world.rng로, 변종 설정이 없으면 rng를 안 씀). 빠른 요원: 걷기 ×1.5, 조준 ×0.75. 방패 요원: 걷기 ×0.7, 앞에서 오는 플레이어 총알을 막음(shieldBlock 이벤트, 불꽃) — 조준·발사 중에는 방패를 등에 메서 맞음. 뒤에서 쏘기·점프킥·깔림·전등은 통함.
- 총알: 쏜 사람과 총구 사이(40px)에 붙어 선 상대도 첫 틱에 맞는다(전에는 서로 못 맞혀서 영원히 대치). 새 적의 첫 쿨다운은 정수(홀수 fireCooldown에서 -0.5로 멈춰 영원히 안 쏘던 버그).

## 그래픽 구성(렌더 전용, `src/sim` 무관)
- `src/render/fx.js`: 틱마다 `world.events`를 읽어 총알 궤적·전등 불꽃·먼지·문서 반짝임·점수 팝업·약한 화면 흔들림(최대 10px). main.js가 `fx.ingest(world)`/`fx.update(dt)`/`fx.draw`.
- 엘리베이터: 도르래(통로 위), 케이블, 차 천장 불빛, 층 표시등(현재 층 숫자+정렬 램프), 호출 패널.
- 졸라맨: 문 들어가기/나오기 페이드, 쓰러짐(rig의 fall 자세 → 회색 → 블록). 적 변종은 `e.variant`가 'fast'(보라 양복)·'shield'(방패)일 때 그려짐. 방패는 `shieldUp(e)`이면 앞, 조준·발사 중이면 등 뒤. 방패에 막힌 총알은 fx 불꽃.
- 빨간 문 = 플로피 디스크 아이콘. 타이틀에 주인공+플로피, clear 화면에 주차장 탈출 차 장면(`drawScene(..., ms)`).

## 조작·메뉴·난이도 (2026-11-27 사용자 요청)
- **엘리베이터로 빨려 들어가는 거리 절반**: 예전엔 문간(통로 중심에서 55px)에 닿기만 해도 탑승, 이제 `BOARD_REACH_PX = 28` 안에서만. 열린 차의 문간은 걸어 들어갈 수 있고, 문이 닫힌 채 서 있는 차의 문간에 서 있으면 복도로 한 걸음 물러난다(움직이는 차의 깔림·밀어냄 규칙은 그대로). 점프로 지나가면 타지 않음.
- **일시정지**: 패드 영역 위 가운데 버튼, Esc/P, 앱이 뒤로 가면 자동. 메뉴: 재개 / 다시 시작 / 로비로(타이틀). `src/game/pause.js`, 그림은 `render/ui.js`.
- **난이도 설정**(설정 화면, 저장됨): 쉬움(=지금까지의 게임 그대로, 리플레이 동일) / 중간 / 어려움. `applyLevel`(src/sim/difficulty.js): 중간·어려움은 출현 간격 ×0.75/×0.55, 적 +1/+2, 속도 ×1.15/×1.3, 시야 +100/+200, 조준 ×0.85/×0.7(최소 10틱), 쿨다운 ×0.85/×0.7, 접근 거리 120/90px(쉬움 160), 똑똑한 조준 확률 0.35/0.6(엎드리면 낮게, 점프하면 높게). 다음 판부터 적용. 봇 측정은 `LEVEL=normal node tools/botrate.mjs`.
- **라이트 모드 삭제**(메뉴·T 키): 앱은 항상 dark. light 팔레트 코드는 개발 스틸(`?theme=light`)용으로만 남아 있음 — 지워도 됨.

## 인트로 컷신(2026-11-28, `src/game/intro.js`·`src/render/intro.js`, `src/sim` 무변경)
- 10초 = **600틱**(루프 60Hz 틱으로 진행, 실시간 ms 안 씀). ① city 0~180: 밤 도시 위에서 카메라가 천천히 내려가(smoothstep) 적 본부 타워(빨간 네온 테두리·깜박이는 비컨)가 아래에서 올라옴 ② roof 180~360: 옥상에서 주인공이 플로피를 꺼내 들고 절반 지점부터 웅크려 내려다봄, 아래층 불 켜진 창 뒤로 선글라스 요원 실루엣이 왼→오 지나감 ③ logo 360~600: 엘리베이터 문 엠블럼+▲▼와 "STICKMAN / ELEVATOR SPY" 네온이 깜박이며 켜지고(60틱 뒤 완전 점등) "TAP TO START"가 30틱마다 깜박임. 컷마다 14틱 검은 페이드.
- 터치·Space·Enter·Esc·패드 A/B: ①② 중이면 건너뛰기 → 타이틀, ③ 중이면 시작 → 바로 stage 플레이. 600틱이 지나면 타이틀. 장면 흐름 title ⇄ intro, intro → play.
- **처음 실행 때만 자동**: 설정에 `introSeen`이 없고 `?play`·`?record`가 아닐 때. 인트로가 끝나면(어떤 결과든) `introSeen: true` 저장. 타이틀의 "Watch intro" 버튼(`INTRO_ENTRY`, 설정 버튼 아래)으로 다시 보기.
- 색은 `theme.intro` 그룹(dark/light 같은 키, light는 노을 버전), 글자는 `intro.*`·`title.intro` 키. 로고는 게임 이름 글자와 엘리베이터 문 엠블럼으로 만든 자체 디자인(원작 로고·그래픽 아님).
- 녹화 모드에서 `__rec.drawIntro(tick)`로 아무 틱이나 그림(스틸 도구가 사용).

## 히든방 미니게임(2026-11-27, `src/sim/minigame.js`·`src/render/minigame.js`)
- 히든문에 들어가면 복도가 멈추고 미니게임 5종 중 하나(world.rng)가 시작된다. 상태는 `world.minigame`(해시 포함). 승리: +500, 30초 방탄 다시 채움, 방탄 아이템. 실패: 보상 없이 복도로.
- SAFE CRACK(다이얼 3단계, 단계마다 방향 반전·가속·홈 축소, 빗나가면 다이얼이 튐, 2번 실수면 실패), CIRCUIT TAP(불꽃 7개·빨간 미끼 2개, 놓치거나 잘못 누르면 실수, 2번이면 실패), CODE SCAN(5자리를 한 키씩 보여 줌, 첫 실수는 다시 보여 주고 두 번째에 실패), LASER GRAB(고정 낮은 빔·머리 높이 빔·깜박이는 커튼·움직이는 낮은 빔, 첫 피격은 출발점으로, 두 번째 실패; 미니게임 전용 짧은 점프 30틱), LOCKPICK(핀 4개, 전단선에서 FIRE, 빗나가면 앞 핀이 떨어짐, 3번 실패).
- 제한 10~12초, 실수 램프·카운트다운 링·성공/실패 번쩍임, 끝나면 50틱 결과 배너(ACCESS GRANTED / ALARM!) 뒤 복도로. 색은 theme.mg, 글자는 mg.* 키.
- 원래 병렬 세션이 만든 4종 시제품(커밋 안 된 상태)을 사용자 요청으로 넘겨받아 다시 만들었다. 봇은 5종 모두 30/30(1.7~2.8초). 스틸: `node tools/stills.mjs --mg`.

## 그래픽 마감(2026-11-27, 렌더 전용 — `src/sim` 무변경)
- `src/render/ui.js`: `fitFont`·`fitText`(글자가 박스를 넘으면 글꼴을 줄이고 fillText maxWidth도 줌, 최소 18px), `drawButton`(네온 패널 버튼, 모든 메뉴 버튼이 사용). 장면 배너 줄도 화면 폭에 맞춤.
- 터치 조작(`drawControls`): 바깥 링(누르면 네온·두껍게), 눌리면 작아지는 원판, 안쪽 테, 누르면 밝아지는 아이콘. FIRE는 조준 링 안의 권총, JUMP는 이중 꺾쇠+바닥 선. 패드 영역 위쪽 네온 선.
- **뷰 모델로만 그리고 아직 입력·장면에 연결하지 않은 것**(연결하려면 `main.js`·`scenes.js` 수정이 필요한데, 이 작업 범위에서 제외됨): `PAUSE_BUTTON`(패드 영역 위 가운데 x540 y1500 r42, 양쪽 배치 버튼과 겹치지 않음)·`drawPauseOverlay`·`pauseHit`; `drawStageSelect`·`stageSelectModel`·`stageSelectHit`(2×5 카드, 테마 포인트 색 `stageAccent`, FREE, 자물쇠, 클리어 별·임무 메달 배지, 데일리 카드, Back); `drawDailyCard`; `drawLeaderboard`(상위 10 + 10위 밖의 내 기록 줄, 1~3위 메달, YOU). 스틸: `node tools/stills.mjs --ui`.
- stage01 힌트(실제 게임에 보임): 처음 90초 동안 아이콘 말풍선 — 플레이어 층의 수동·화물 통로 앞 ▲▼(그 층에 차가 열려 서 있으면 숨김), 매달린 전등 옆 점프+조준, 가까운 폭탄 위 점프 아치. `hintSpots(world)`(view.js), `drawHintBubble`(ui.js).
- 고스트: `drawStickman(..., { role: 'ghost' })` — theme.ghost 단색, 투명도 0.45, 빛 번짐, 옷·그림자 없음.
- 새 색 그룹 ui·hint·ghost와 controls.iconOn/inner/edge는 기존 색과 겹치지 않는다(`tests/render/ui-colors.test.js`가 검사). 새 글자 키: pause.*, select.*, stagetheme.*, daily.*, board.*.

## 미뤄 둔 문제
- 실제 게임패드·기울기 센서 미검증(이 PC의 브라우저는 센서 권한 "denied", 설정 화면에 안내 표시).
- 터치 RUN 버튼 없음(스펙상 달리기는 기울기로만). 틱 사이 보간 없음(120Hz 화면에서 약간 끊김 가능).

## Android (2차 진행 중, 계획: docs/superpowers/plans/2026-11-27-android-packaging.md)
- Capacitor 8.6.3, appId `com.jinsideprojects.aufzugspy`, webDir `dist`, `android/` 생성됨, 세로 고정.
- **빌드용 SDK: `D:\Android\Sdk`**(platforms 36·37.0, build-tools 35·36·37, cmdline-tools). `android/local.properties`(git 제외)는 `sdk.dir=D:/Android/Sdk` — 역슬래시 하나면 이스케이프돼서 빌드가 깨진다.
- **JDK 21 필요**(Capacitor 8): `D:\Android\Jdk\temurin-21\jdk-21.0.12.1+1`. PATH의 Java 17로는 안 됨.
- 빌드: `powershell -File tools/android-build.ps1`(이 셸에만 JAVA_HOME/ANDROID_HOME 설정, `npm run build`와 `npx cap sync android`까지 함께 실행) → `android/app/build/outputs/apk/debug/app-debug.apk`(약 5.4MB, 디버그 서명). 설치: `adb -s 38cb7631 install -r <apk>`.
- 기기 연결용 adb: `C:\Users\hissh\.bubblewrap\android_sdk\platform-tools\adb.exe`(무선 디버깅). Bubblewrap SDK는 platforms 36 / build-tools 35.0.0·36.1.0도 있음.
- Android Studio는 설치돼 있지만 그 설정의 SDK 경로(`%LOCALAPPDATA%\Android\Sdk`)는 비어 있음 → Studio에서 열 때 Settings > Android SDK 위치를 `D:\Android\Sdk`로 지정.
- 2026-11-27: 탭 이동·멈춤 보조·조작 배치가 들어간 APK를 다시 설치(logcat 앱 오류 없음, `libmigui.so` 메시지는 MIUI 시스템 것).
- 2026-11-27: 디버그 APK를 Redmi Note 9S 휴대폰(adb 38cb7631, 무선 디버깅)에 설치·실행 확인 — 타이틀 화면 정상, 앱 프로세스 logcat에 E/F 없음(MIUI 자체 System.err 경고만). 태블릿은 아직.
- **전체 화면(완료)**: `MainActivity`가 상태바·내비게이션 바를 숨김(가장자리 스와이프로 잠깐 표시). 휴대폰에서 직접 보는 확인만 실기 체크리스트에 남아 있음. 앱 아이콘·시작 화면은 게임 리그로 그려 생성: `node tools/make-icons.mjs`(개발 서버 필요) → `android/app/src/main/res`의 mipmap·splash 교체.
- 2026-11-27: 그래픽 완성판 APK를 휴대폰에 설치·실행(앱 로그 오류 없음). 실기 화면 확인은 사용자 몫.
- 2026-11-27: 적 생성 분산·변종·스테이지 2~10이 들어간 APK(약 5.4MB)를 휴대폰에 설치·실행 — 타이틀에 STAGE 1 표시, 앱 로그 오류 없음(libmigui.so는 MIUI 것). 플레이 느낌 확인은 사용자 몫.
- 2026-11-27: 3라운드(점프 사격 높이·방탄·히든문·바닥 아이템·파란 문 봉쇄·호출 화살표·통로 연장) APK를 휴대폰에 설치·실행, 앱 오류 없음.
- 2026-11-27: 복도 폭탄이 들어간 APK 설치·실행, 앱 오류 없음.
- 2026-11-27: 4라운드(임무·급행 통로·환승 퍼즐) APK 설치·실행, 앱 오류 없음. 크기 7.0MB — 같은 폴더에서 작업 중인 효과음 세션의 아직 커밋 안 된 `public/`(소리 파일)이 Vite로 함께 들어감.
- 아직 안 한 것: 태블릿 설치·실행, 실기 체크리스트(계획 Task 5. 상태바 숨김이 실제로 보이는지 확인 포함).

## 할 일 목록(아직 만들지 않음) — 로직 작업, 다른 에이전트 담당
- ~~적 생성 편중~~, ~~스테이지 2~10~~, ~~적 변종~~, ~~3라운드 5기능~~ — 2026-11-27 완료(위 '주요 결정').
- **봇이 히든문을 모름**: 일부러 전등을 쏴서 히든문을 찾지 않는다(FEATURES=1도 아이템·봉쇄만).
- **진행 저장·스테이지 선택 화면**: 지금은 클리어하면 다음 스테이지로 이어질 뿐, 앱을 닫으면 처음부터. 무료(1~3)/잠금 표시는 5차 구매와 같이.
- **쉬운 모드(층 번호 탭 이동)**: 엘리베이터 안에서 층 번호를 탭하면 그 층으로 자동 이동. 사용자 요청으로 보류.

## 다음 할 일 (2026-11-27 정리, 3라운드 반영)

### 지금까지 한 것
- 1차 계획(Task 1~10) 완료: 결정론 시뮬레이션, 엘리베이터(운전·자동·화물·호출), 플레이어, 적(엘리베이터 탑승 포함), 총·점프킥·깔림·전등, 문서·탈출, 목숨·점수·장면, 게임패드·기울기·설정.
- 최종 리뷰 수정 + 2라운드 요청: 적 엘리베이터 탑승, 깔림 규칙(플레이어는 내려오는 차에만), lateBoard 1회, 문 다시 열기, 스테이지별 난이도(stage01=easy, 봇 클리어 80%).
- 고스트 대비 결정론 정리(포물선 점프, world.tuning 고정, 블록 색 테마화), 재시작 위치 검사, safe-area 배치.
- 2차(진행 중): Capacitor 8 Android 프로젝트, 디버그 APK, 전체 화면, 앱 아이콘·시작 화면.
- 휴대폰 피드백 반영: 짧게 탭=한 층, 가장 가까운 층 멈춤 보조(첫 시도 성공률 43~49% → 95~96%), 조작 좌우 배치 설정, 엘리베이터 안에서 죽은 적이 차를 막던 버그 수정.
- 그래픽: 스테이지 테마 6종(+창밖 야경 시차), 엘리베이터 디테일, 문 들어가기·쓰러짐 연출, 적 변종 그림, 효과(fx.js), 플로피 문서 아이콘, 탈출 차 장면.
- 로직: 적 생성 분산, 적 변종(빠른·방패), 스테이지 2~10 + 난이도 곡선 + 클리어 후 다음 스테이지, 근접 사격·쿨다운 버그 수정, 봇 개선(방패 대응·주차된 차 열고 지나가기).
- 3라운드: 점프 사격 전등 높이, 방탄(시간·아이템), 히든문, 바닥 아이템, 파란 문 봉쇄, 호출 화살표, 자동 엘리베이터 없이도 모든 층 도달(통로 연장).
- 테스트 473개 통과. 원격 jin-sideprojects/aufzug-spy main에 모두 푸시됨.

### 휴대폰(Redmi Note 9S, adb 38cb7631)에서 확인한 느낌 (사용자 피드백)
- 처음: 엘리베이터를 한 번에 층에 맞추기 어려웠다 → 탭 이동·멈춤 보조로 수정함.
- 적이 특정 층에서만 쉴 새 없이 나온다 → 생성 분산으로 수정함(휴대폰에서 다시 확인 필요).
- 엘리베이터 안에서 적이 죽으면 그 차를 탈 수 없었다 → 수정함.
- 그래픽 완성판까지 설치 후 사용자 평가: "현재까지 모두 좋아."
- 1스테이지 한 판은 사람 기준 1분 남짓(여러 판 합쳐 7분). 길이는 그대로 둔다.

### 남은 일 (우선순위 순)
1. **휴대폰에서 4라운드 확인**(APK 설치됨): 임무 칩과 잠긴 출구가 이해되는지, 06·09 지선 환승(급행 통과 층 창살), 피격 임무 난이도. 그리고 3라운드·폭탄: 폭탄 넘기 타이밍과 난이도 체감, 히든문 찾기, 방탄 표시, 아이템 줍기(▼), 파란 문 봉쇄, 호출 화살표, 점프 사격이 적을 못 맞히는 것이 괜찮은지, 2~10스테이지 난이도. 느낌에 따라 프리셋·통로 배치 재조정. 그다음 진행 저장/스테이지 선택, 쉬운 모드(층 번호 탭 이동, 보류 중).
2. **2차 마무리**: 태블릿 실기(무선 디버깅 연결 → `adb install -r` → 실행·logcat). 실기 체크리스트: 터치 지연·멀티터치, 60fps 유지(긴 플레이), safe-area 실제 값과 버튼 위치, 상태바 숨김 확인, 백그라운드 복귀 시 일시정지, 기울기 권한(WebView), 블루투스 게임패드.
3. **3차**: 소리(스튜디오 `audio/`로 효과음·BGM 생성: 엘리베이터 띵, 문, 발소리, 총, 블록 흩어짐, 문서 획득, 탈출 차).
4. **4차**: 고스트 레이스(시드+입력 기록, 게임 버전 포함), 데일리 챌린지(Play 게임즈 순위표).
5. **5차**: 다국어(기기 언어 자동, en.json 외 언어 표), 일회 구매·복원, 릴리스 서명, 스토어 등록 준비(사용자 계정 작업은 사용자가).
