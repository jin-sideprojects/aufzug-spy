# Stickman Elevator Spy — 1차 구현 계획: 브라우저에서 돌아가는 1스테이지

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 브라우저(9:16)에서 졸라맨이 엘리베이터를 직접 운전하고, 문서를 모으고, 적을 피해 탈출하는 1스테이지를 플레이할 수 있게 만든다.

**Architecture:** 게임 규칙은 `src/sim/`의 **결정론 시뮬레이션**(60Hz 고정 단계, 시드 난수, 입력 = 비트 명령 정수)으로만 바뀐다. 그리기(`src/render/`)와 입력(`src/input/`)은 시뮬레이션을 읽기만 하고 명령만 넣는다. 졸라맨 그림은 GrowKaz 스튜디오 엔진을 `vendor/growkaz/`로 복사해 어댑터 하나로 감싼다.

**Tech Stack:** JavaScript(ES 모듈), Vite(개발 서버/빌드), Vitest(테스트), HTML canvas. 외부 게임 엔진 없음.

**Spec:** `docs/superpowers/specs/2026-11-27-stickman-elevator-spy-design.md`

**이 계획의 범위 밖 (다음 계획들):**
- 2차: Capacitor Android 포장, 태블릿 실기 테스트, 성능 점검
- 3차: 스테이지 2~10, 빌딩 테마, 난이도 곡선, 소리(스튜디오 `audio/`)
- 4차: 고스트 레이스, 데일리 챌린지(Play 게임즈 순위표)
- 5차: 다국어(기기 언어 자동), 결제(일회 구매·복원), 스토어 준비

## Global Constraints

- 작업 폴더: `D:\3d-video-studio\stickman-elevator-spy\` (새 Git 저장소). 스튜디오 `D:\3d-video-studio\growkaz-stickman-studio\`는 **읽기만 한다.** 확정 결과물(MBTI 31편, `out_all/`, `out_shorts/`)은 건드리지 않는다.
- Windows: Git Bash는 `/d/...`, Node/Python에는 `D:/...` 경로.
- 화면 비율 9:16, 논리 해상도 1080×1920. 위쪽 75%(0~1440px) 게임 화면, 아래 25%(1440~1920px) 터치 버튼 영역.
- 시뮬레이션: 60Hz 고정 단계. `Math.random()`, `Date.now()`, `performance.now()`를 `src/sim/` 안에서 쓰지 않는다.
- 탈락 연출은 **회색 → 블록으로 흩어지기**. 피 표현 금지.
- 원작(Taito *Elevator Action*)의 이름, 로고, 그래픽, 사운드 사용 금지.
- 스튜디오 pop 스타일, 시네마 바 없음.
- 화면에 나오는 글자는 모두 `src/i18n/en.json`의 키로만 가져온다(다국어는 5차지만, 코드에 글자를 직접 쓰지 않는 규칙은 지금부터).
- 사용자와는 한국어로 소통. Task 1과 Task 5 끝에서 **사용자 확인을 받고 멈춘다.**

## Review Focus

1. **앱/탭이 백그라운드로 갔다 돌아올 때**: 시간이 한꺼번에 흘러 엘리베이터나 적이 순간이동하면 안 된다. 기대: 자동 일시정지, 복귀 후 이어서. → Task 5 `loop.test.js`
2. **버튼을 누른 채 손가락이 버튼 밖으로 미끄러질 때**: 입력이 눌린 채로 남으면 엘리베이터가 계속 간다. 기대: 버튼 밖으로 나가면 떼어진 것으로 처리. → Task 5 `touch.test.js`
3. **▲를 누른 채 동시에 쏘기**(멀티터치): 두 번째 터치가 첫 번째를 끊으면 안 된다. → Task 5 `touch.test.js`
4. **엘리베이터를 층 사이에 세웠을 때**: 문이 열리거나 내릴 수 있으면 안 된다. 기대: 허용 오차 안에서만 열림. → Task 3 `elevator.test.js`
5. **9:16이 아닌 화면**(태블릿 4:3, 넓은 브라우저): 버튼이 화면 밖으로 나가거나 터치 좌표가 어긋나면 안 된다. 기대: 레터박스, 터치 좌표는 논리 좌표로 변환. → Task 5 `viewport.test.js`

---

## 파일 구조

```
stickman-elevator-spy/
  index.html
  package.json
  vite.config.js
  vendor/growkaz/            # 스튜디오 엔진 복사본 (Task 1)
    README.md                # 어디서 언제 복사했는지, 무엇을 고쳤는지
  src/
    main.js                  # 진입점: 캔버스, 루프, 장면 연결
    sim/
      constants.js           # 모든 조정 수치
      rng.js                 # 시드 난수
      input.js               # 입력 명령 인코딩
      building.js            # 스테이지 정의 → 빌딩 상태
      elevator.js            # 엘리베이터 운전·정렬·문
      player.js              # 플레이어 상태 기계
      enemy.js               # 적 생성·행동
      combat.js              # 총알, 충돌, 깔림, 전등
      world.js               # 전체 단계 진행, 승패, 해시
    render/
      stickman.js            # vendor 리그 어댑터
      view.js                # 빌딩·카메라·HUD 그리기
      shatter.js             # 회색 → 블록 흩어지기 효과
    input/
      keyboard.js
      touch.js
      viewport.js            # 화면 ↔ 논리 좌표, 레터박스
    game/
      loop.js                # 고정 단계 누적기, 일시정지
    i18n/en.json
  stages/stage01.json
  tests/                     # src와 같은 구조
```

## 공통 인터페이스 (모든 Task가 따름)

```js
// src/sim/input.js
export const BTN = { LEFT:1, RIGHT:2, UP:4, DOWN:8, FIRE:16, JUMP:32 };
// 입력 명령 = 위 비트의 OR인 정수 (Task 10에서 RUN:64 추가)

// src/sim/world.js
createWorld(stageDef: StageDef, seed: number): World
step(world: World, cmd: number): void      // 1틱 = 1/60초
worldHash(world: World): string            // 결정론 테스트용
world.status: 'playing' | 'won' | 'lost'
```

---

### Task 1: 프로젝트 뼈대 + 스튜디오 엔진 조사·복사 (확인 지점)

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `vendor/growkaz/README.md`, `src/render/stickman.js`, `tests/render/stickman.test.js`
- Copy (읽기 전용 원본에서): 스튜디오 `engine/rig2d.js`, `engine/fx2d.js`, `engine/core.js`(rig2d가 의존할 때만) → `vendor/growkaz/`

**Interfaces:**
- Produces: `drawStickman(ctx, pose, opts)` — `pose`는 `{ action: 'idle'|'walk'|'run'|'jump'|'duck'|'shoot'|'ride', phase: number /*0~1*/, facing: 1|-1 }`, `opts`는 `{ x, y, scale, tint?: string, alpha?: number }`. `phase`는 호출하는 쪽이 매 틱 넘긴다(시간을 리그가 스스로 읽지 않음).

- [ ] **Step 1:** `git init`, Vite + Vitest 설치(`npm i -D vite vitest`), `npm test`가 빈 상태로 통과하는지 확인.
- [ ] **Step 2:** 스튜디오 `engine/rig2d.js`, `fx2d.js`, `core.js`, `player.js`를 **읽기만** 하고 다음을 정리: 포즈를 무엇으로 계산하는가(샷 시작 기준 시간? 프레임 번호?), 걷기·점프·엎드리기·쏘기에 쓸 수 있는 동작이 이미 있는가, 전역 상태나 DOM 의존이 있는가.
- [ ] **Step 3:** 필요한 파일만 `vendor/growkaz/`로 복사. `README.md`에 원본 경로, 복사 날짜, 원본 수정 시각(stat), 고친 내용 기록. 스튜디오 폴더 수정 시각이 작업 전후로 같은지 확인.
- [ ] **Step 4: 실패하는 테스트 작성** `tests/render/stickman.test.js`
  ```js
  test('drawStickman은 같은 pose에 같은 그리기 호출을 만든다', () => {
    const a = recordCalls(ctx => drawStickman(ctx, {action:'walk', phase:0.25, facing:1}, {x:100,y:200,scale:1}));
    const b = recordCalls(ctx => drawStickman(ctx, {action:'walk', phase:0.25, facing:1}, {x:100,y:200,scale:1}));
    expect(a).toEqual(b);
  });
  test('facing -1은 좌우 반전된다', () => { /* 첫 선분의 x 부호가 반대 */ });
  ```
  `recordCalls`는 canvas 2D 메서드 호출을 배열로 기록하는 가짜 ctx(테스트 도우미, `tests/helpers/fakeCtx.js`).
- [ ] **Step 5:** 테스트 실패 확인 → `src/render/stickman.js`에 어댑터 구현(vendor 리그 호출, 시간 대신 `phase` 사용) → 통과 확인.
- [ ] **Step 6:** `index.html`에 동작 7개를 나란히 반복 재생하는 미리보기 페이지. `npm run dev`로 확인하고 스크린샷.
- [ ] **Step 7:** 커밋 `feat: scaffold + growkaz stickman adapter`
- [ ] **Step 8: 사용자에게 보고하고 멈춤.** 보고 내용: 재사용 범위, 고친 내용, 없어서 새로 만든 동작, 미리보기 스크린샷.

---

### Task 2: 시뮬레이션 핵심 (난수, 입력, 월드 틀, 결정론)

**Files:**
- Create: `src/sim/constants.js`, `rng.js`, `input.js`, `building.js`, `world.js`, `stages/stage01.json`(최소 3층 1통로 임시본)
- Test: `tests/sim/rng.test.js`, `tests/sim/world.test.js`

**Interfaces:**
- Produces:
  - `createRng(seed:number) -> { next(): number /*[0,1)*/, int(min:number, max:number): number /*포함*/ }` (mulberry32)
  - `StageDef` = `{ id, floors: number, shafts: [{ id, col: number, kind: 'manual'|'auto'|'cargo', minFloor, maxFloor, startFloor }], doors: [{ floor, col, kind: 'red'|'blue' }], lights: [{ floor, col }], spawn: { floor, col }, exit: { floor: 0, col } }` — 층 번호는 0이 맨 아래(탈출층), `floors-1`이 옥상. `col`은 0~11 가로 칸(한 칸 = 90px).
  - `createBuilding(def) -> Building`, `createWorld(def, seed)`, `step(world, cmd)`, `worldHash(world)`
  - `constants.js`: `TICK_HZ = 60`, `FLOOR_PX = 320`, `COL_PX = 90`, `VISIBLE_FLOORS = 4.5`

- [ ] **Step 1: 실패하는 테스트**
  ```js
  test('같은 시드는 같은 수열', () => { expect(seq(createRng(42),5)).toEqual(seq(createRng(42),5)); });
  test('다른 시드는 다른 수열', () => { expect(seq(createRng(1),5)).not.toEqual(seq(createRng(2),5)); });
  test('int는 범위 안', () => { const r=createRng(7); for(let i=0;i<1000;i++){const v=r.int(3,5); expect(v>=3&&v<=5).toBe(true);} });
  test('결정론: 같은 시드+같은 입력 600틱 → 같은 해시', () => {
    const cmds = randomCmds(600, 99);
    expect(run(stage01, 5, cmds)).toBe(run(stage01, 5, cmds));
  });
  test('입력 하나만 달라도 해시가 달라진다', () => { /* cmds[300] ^= BTN.RIGHT */ });
  ```
- [ ] **Step 2:** 실패 확인
- [ ] **Step 3:** 구현. `worldHash`는 월드 상태를 키 정렬 JSON으로 만든 뒤 FNV-1a 32비트 해시(16진 문자열). 이 단계에서 `step`은 틱 카운터와 플레이어 위치 갱신 정도만 한다.
- [ ] **Step 4:** 통과 확인
- [ ] **Step 5:** 커밋 `feat: deterministic sim core`

---

### Task 3: 엘리베이터 (핵심 손맛)

**Files:**
- Create: `src/sim/elevator.js`
- Modify: `src/sim/world.js`, `src/sim/constants.js`
- Test: `tests/sim/elevator.test.js`

**Interfaces:**
- Consumes: `StageDef.shafts`, `BTN`
- Produces:
  - `Elevator` = `{ shaftId, kind, y: number /*층 단위 실수, 0.0 = 0층*/, vy, doors: 'closed'|'opening'|'open'|'closing', doorT: number, rider: 'player'|null, dir: 1|-1 /*auto용*/ }`
  - `alignedFloor(el) -> number|null` — `|y - round(y)| <= STOP_TOLERANCE`이고 `vy == 0`일 때만 층 번호
  - `stepElevator(el, drive: -1|0|1, shaft) -> void` — `drive`는 탑승자가 있을 때 ▲(1)/▼(-1)/없음(0)
- `constants.js` 추가: `ELEV_SPEED = { manual: 2.4, cargo: 1.2, auto: 1.6 }` (층/초), `ELEV_ACCEL = 12` (층/초², 즉 반응이 빠름), `STOP_TOLERANCE = 0.06` (층), `DOOR_TICKS = 12`, `AUTO_WAIT_TICKS = 90`, `LATE_BOARD_WINDOW = 0.25` (문 닫힘 진행률 마지막 25% 구간 = 타이밍 보너스)

- [ ] **Step 1: 실패하는 테스트**
  ```js
  test('▲를 누르는 동안만 올라가고 떼면 바로 멈춘다', () => { /* 30틱 drive=1 → y 증가; 이후 drive=0 6틱 안에 vy==0 */ });
  test('maxFloor 위로, minFloor 아래로 가지 않는다', ...);
  test('층 사이(y=2.5)에 멈추면 alignedFloor는 null, 문은 닫힌 채', ...);           // Review Focus 4
  test('y=3.05에 멈추면 3층으로 정렬되고 문이 열린다', ...);
  test('정렬되면 y가 정확히 정수로 붙는다(스냅)', ...);
  test('y=3.07(허용 오차 밖)이면 열리지 않는다', ...);
  test('auto는 끝 층에서 AUTO_WAIT_TICKS 기다린 뒤 방향을 바꾼다', ...);
  test('문이 움직이는 동안(opening/closing)에는 엘리베이터가 움직이지 않는다', ...);
  ```
- [ ] **Step 2:** 실패 확인
- [ ] **Step 3:** 구현. 속도는 `ELEV_ACCEL`로 목표 속도(`drive * ELEV_SPEED[kind]`)에 다가간다. `drive=0`이 되면 같은 가속도로 감속, 멈춘 순간 허용 오차 안이면 정수로 스냅하고 문 열기 시작. 문은 `closed → opening(DOOR_TICKS) → open → closing(DOOR_TICKS) → closed`. 탑승자가 ▲/▼를 누르면 `open`에서 `closing`으로.
- [ ] **Step 4:** 통과 확인
- [ ] **Step 5:** 커밋 `feat: drivable elevators with floor alignment`

---

### Task 4: 플레이어 (걷기, 점프, 엎드리기, 타고 내리기)

**Files:**
- Create: `src/sim/player.js`
- Modify: `src/sim/world.js`, `src/sim/constants.js`
- Test: `tests/sim/player.test.js`

**Interfaces:**
- Consumes: `Elevator`, `alignedFloor`, `BTN`
- Produces: `Player` = `{ floor: number, x: number /*px*/, vx, state: 'idle'|'walk'|'jump'|'duck'|'ride'|'dead', facing: 1|-1, ridingShaft: string|null, animPhase: number }`, `stepPlayer(world, cmd)`
- `constants.js` 추가: `WALK_SPEED = 300` (px/초), `JUMP_TICKS = 36`, `JUMP_HEIGHT_PX = 110`

- [ ] **Step 1: 실패하는 테스트**
  ```js
  test('◀▶로 걷고 벽(col 0, col 11 끝)을 넘지 않는다', ...);
  test('통로 앞에서 문이 열린 엘리베이터에 ▲/▼ 없이 들어서면 탑승(state ride)', ...);
  test('문이 닫힌 엘리베이터에는 탈 수 없다', ...);
  test('탑승 중 ▲▼는 엘리베이터 drive가 되고 플레이어는 엘리베이터와 같이 움직인다', ...);
  test('탑승 중 ▼는 엎드리기가 아니라 drive -1이다', ...);                    // 스펙 5.6 [빌더] 결정
  test('탑승 중 정렬되어 문이 열렸을 때 ◀▶로 내린다; 층 사이에서는 못 내린다', ...);
  test('복도에서 ▼는 엎드리기, 점프 중에는 다른 점프 불가', ...);
  test('문이 닫히는 마지막 25% 구간에 탑승하면 world.events에 {type:"lateBoard"}', ...);
  ```
- [ ] **Step 2:** 실패 확인
- [ ] **Step 3:** 구현 (`animPhase`는 상태별로 틱마다 증가, 0~1 순환 — 렌더가 `drawStickman`에 넘김)
- [ ] **Step 4:** 통과 확인
- [ ] **Step 5:** 커밋 `feat: player movement and riding`

---

### Task 5: 화면·입력·루프 → 첫 시제품 (확인 지점)

**Files:**
- Create: `src/game/loop.js`, `src/input/keyboard.js`, `src/input/touch.js`, `src/input/viewport.js`, `src/render/view.js`, `src/i18n/en.json`
- Modify: `src/main.js`, `stages/stage01.json`(6층, manual 통로 1개 + auto 통로 1개)
- Test: `tests/game/loop.test.js`, `tests/input/touch.test.js`, `tests/input/viewport.test.js`

**Interfaces:**
- Produces:
  - `createLoop({ onTick: () => void, onDraw: (alpha:number) => void }) -> { feed(nowMs:number): void, pause(): void, resume(): void, paused: boolean }` — 한 번의 `feed`에서 최대 `MAX_CATCHUP_TICKS = 5`틱까지만 진행, 나머지 누적 시간은 버린다
  - `createViewport(screenW, screenH) -> { scale, offsetX, offsetY, toLogical(px, py) -> {x, y} }` — 논리 1080×1920을 화면 안에 맞추는 레터박스
  - `createTouchPad(layout) -> { onPointer(type:'down'|'move'|'up'|'cancel', id:number, x:number, y:number): void, cmd(): number }` — `x,y`는 논리 좌표. 버튼 배치 `layout`은 `{ LEFT:{x,y,r}, ... }` 원형 영역(반지름 r)
  - `createKeyboard(target) -> { cmd(): number }` (화살표 = 방향, Space = JUMP, X = FIRE)
  - `drawWorld(ctx, world, camera)` — 카메라는 플레이어 층을 따라 부드럽게 이동(그리기 전용, 시뮬레이션 상태 아님)

- [ ] **Step 1: 실패하는 테스트**
  ```js
  // loop.test.js — Review Focus 1
  test('feed 사이 10초가 흘러도 최대 5틱만 진행', () => { /* onTick 호출 수 <= 5 */ });
  test('pause 중에는 틱이 진행되지 않고 resume 후 순간이동이 없다', ...);
  // touch.test.js — Review Focus 2, 3
  test('버튼 안에서 down → 그 버튼 비트가 켜진다', ...);
  test('누른 채 버튼 밖으로 move → 비트가 꺼진다', ...);
  test('pointer 1이 UP을 누른 채 pointer 2가 FIRE → 두 비트 모두 켜짐', ...);
  test('pointer 2를 떼도 pointer 1의 UP은 유지', ...);
  test('cancel은 up과 같다', ...);
  // viewport.test.js — Review Focus 5
  test('1600×1200(4:3 가로)에서 논리 화면이 가운데 맞고 좌우 여백이 생긴다', ...);
  test('toLogical은 여백을 빼고 축척을 되돌린다; 버튼 중심 좌표가 왕복 변환 후 같다', ...);
  ```
- [ ] **Step 2:** 실패 확인
- [ ] **Step 3:** 구현. `main.js`: `visibilitychange`로 숨겨지면 `pause()`, 보이면 `resume()`. `requestAnimationFrame`마다 `loop.feed(now)`. 매 틱 `step(world, keyboard.cmd() | touch.cmd())`. 화면 아래 25%에 버튼 6개 그리기(◀▶ 왼쪽 아래, ▲▼ 그 위, 🔫 ⤴ 오른쪽). 버튼 라벨이 글자면 `en.json` 키를 쓴다.
- [ ] **Step 4:** 통과 확인
- [ ] **Step 5:** `npm run dev`로 브라우저(개발자도구 9:16 기기 모드)에서 엘리베이터를 직접 몰아 본다. 정렬 스냅, 문 열림, 탑승/하차를 영상이나 GIF로 기록.
- [ ] **Step 6:** 커밋 `feat: playable elevator prototype`
- [ ] **Step 7: 사용자에게 보고하고 멈춤.** 사용자가 손맛을 보고 `ELEV_SPEED`, `ELEV_ACCEL`, `STOP_TOLERANCE`를 조정할 수 있게 개발용 조정 패널(`?tune=1`일 때만 표시)을 함께 제공한다. 승인 후 다음 Task로.

---

### Task 6: 문서(빨간 문)와 탈출

**Files:**
- Modify: `src/sim/world.js`, `src/sim/building.js`, `src/render/view.js`, `src/i18n/en.json`
- Test: `tests/sim/docs.test.js`

**Interfaces:**
- Produces: `world.docs: { total: number, collected: number }`, 문 상태 `door.used: boolean`, 이벤트 `{type:'docCollected', floor, col}`, `{type:'escape'}`; `world.status = 'won'`

- [ ] **Step 1: 실패하는 테스트**
  ```js
  test('빨간 문 앞에서 ▲를 누르면 문에 들어가 문서를 얻는다(약 30틱 뒤 나옴)', ...);
  test('같은 문은 두 번 셀 수 없다', ...);
  test('문서를 다 모으지 않으면 탈출 지점에 가도 won이 아니다', ...);
  test('다 모으고 0층 탈출 칸에 도달하면 status=won', ...);
  ```
- [ ] **Step 2~4:** 실패 확인 → 구현 → 통과 확인 (HUD에 `★ collected/total`)
- [ ] **Step 5:** 커밋 `feat: secret documents and escape`

---

### Task 7: 적, 총, 깔림, 탈락 연출

**Files:**
- Create: `src/sim/enemy.js`, `src/sim/combat.js`, `src/render/shatter.js`
- Modify: `src/sim/world.js`, `src/sim/constants.js`, `src/render/view.js`
- Test: `tests/sim/enemy.test.js`, `tests/sim/combat.test.js`, `tests/render/shatter.test.js`

**Interfaces:**
- Produces:
  - `Enemy` = `{ id, floor, x, state: 'emerge'|'walk'|'aim'|'shoot'|'ride'|'dead', facing, cooldown }` — 파란 문에서 나옴, 생성 간격은 `world.rng`로
  - `Bullet` = `{ floor, x, vx, owner: 'player'|'enemy', high: boolean }` — `high`인 총알은 엎드리면 피한다
  - `createShatter(x, y, seed) -> { blocks: [{x,y,vx,vy,rot}], step(dt), done }` — 회색 블록 12~20개, 시드 고정
- `constants.js` 추가: `BULLET_SPEED = 900`, `PLAYER_FIRE_COOLDOWN = 18`, `ENEMY_FIRE_COOLDOWN = 60`, `MAX_ENEMIES = 4`, `ENEMY_SPAWN_TICKS = [180, 360]`

- [ ] **Step 1: 실패하는 테스트**
  ```js
  test('플레이어 총알이 같은 층 적에 맞으면 적 dead, 이벤트 enemyDown', ...);
  test('엎드린 플레이어는 high 총알에 맞지 않는다', ...);
  test('점프킥(점프 중 적과 겹침)은 적을 쓰러뜨린다', ...);
  test('내려오는 엘리베이터 바닥에 플레이어가 통로 안에서 깔리면 lost', ...);
  test('엘리베이터가 통로 안의 적을 깔면 적 dead', ...);
  test('같은 틱에 플레이어와 적이 동시에 깔리면 둘 다 처리되고 상태가 결정론적', ...);
  test('적 수는 MAX_ENEMIES를 넘지 않는다', ...);
  test('shatter는 같은 시드에 같은 블록 배치, 모든 블록이 회색', ...);
  ```
- [ ] **Step 2~4:** 실패 확인 → 구현 → 통과 확인. 탈락은 `drawStickman`에 `tint:'#888'`로 0.2초 → `shatter`로 전환. 플레이어 `lost` 시 0.8초 연출 후 상태 전환.
- [ ] **Step 5:** 커밋 `feat: enemies, combat, gray-block elimination`

---

### Task 8: 천장 전등

**Files:**
- Modify: `src/sim/combat.js`, `src/sim/world.js`, `src/render/view.js`
- Test: `tests/sim/lights.test.js`

**Interfaces:**
- Produces: `Light` = `{ floor, col, state: 'hanging'|'falling'|'broken' }`, 층 상태 `floor.darkTicks`
- `constants.js` 추가: `LIGHT_FALL_TICKS = 20`, `DARK_TICKS = 180`

- [ ] **Step 1: 실패하는 테스트**
  ```js
  test('점프 중 위로 쏜 총알(또는 전등 칸에서 쏘기)이 전등을 맞히면 falling', ...);   // 조준 방식은 구현자 판단, 테스트로 고정
  test('떨어진 전등 아래 칸의 적은 dead', ...);
  test('전등이 떨어지면 그 층 darkTicks = DARK_TICKS, 어두운 동안 적 발사 쿨다운 2배', ...);
  ```
- [ ] **Step 2~4:** 실패 확인 → 구현 → 통과 확인
- [ ] **Step 5:** 커밋 `feat: shootable ceiling lights`

---

### Task 9: 1스테이지 완성 + 시작/클리어/실패 화면

**Files:**
- Modify: `stages/stage01.json`(15층, manual 2 + auto 1, 빨간 문 5, 전등 6), `src/main.js`, `src/render/view.js`, `src/i18n/en.json`
- Create: `src/game/scenes.js`
- Test: `tests/sim/stage01.test.js`, `tests/game/scenes.test.js`

**Interfaces:**
- Produces: `createScenes() -> { current: 'title'|'play'|'clear'|'fail', go(name), ... }`, 점수 `world.score`(문서 500, 적 100, lateBoard 200, 남은 시간 초당 10), 목숨 3

- [ ] **Step 1: 실패하는 테스트**
  ```js
  test('stage01: 모든 빨간 문과 탈출 칸이 통로로 도달 가능하다', () => { /* 층·통로 그래프 BFS */ });
  test('stage01: 각 통로의 min/max 층이 빌딩 범위 안', ...);
  test('scenes: title → play → (won) clear / (lost, 목숨 0) fail → title', ...);
  test('목숨이 남아 있으면 lost 후 마지막으로 탄 엘리베이터 층에서 다시 시작, 모은 문서는 유지', ...);
  ```
- [ ] **Step 2~4:** 실패 확인 → 구현 → 통과 확인
- [ ] **Step 5:** 처음부터 끝까지 직접 클리어해서 녹화. 걸린 시간 기록(목표 3~5분).
- [ ] **Step 6:** 커밋 `feat: stage 1 complete`

---

### Task 10: 게임패드와 기울기 모드

**Files:**
- Create: `src/input/gamepad.js`, `src/input/tilt.js`
- Modify: `src/main.js`, `src/game/scenes.js`(설정: 기울기 모드 켜기/끄기, 민감도, 기준 각도 맞추기)
- Test: `tests/input/gamepad.test.js`, `tests/input/tilt.test.js`

**Interfaces:**
- Produces:
  - `createGamepad(getPads: () => Gamepad[]) -> { cmd(): number }` — 십자키/왼쪽 스틱(데드존 0.35) → 방향, A = JUMP, B 또는 X = FIRE
  - `createTilt({ sensitivity: number /*0.5~2*/ }) -> { onOrientation(gammaDeg:number): void, calibrate(): void, cmd(): number }` — **LEFT/RIGHT 비트만** 만든다. 기준 각도 대비 ±8° 데드존, ±20° 이상이면 달리기. 달리기는 새 입력 비트 `BTN.RUN = 64`로 시뮬레이션에 넣는다(`src/sim/input.js`에 추가, 달릴 때 속도 `WALK_SPEED * 1.6`)

- [ ] **Step 1: 실패하는 테스트**
  ```js
  test('스틱 0.2(데드존 안)는 입력 없음, 0.5는 RIGHT', ...);
  test('기울기: calibrate 뒤 그 각도가 0, +10°는 RIGHT, +25°는 RIGHT|RUN', ...);
  test('기울기 모드는 UP/DOWN/FIRE/JUMP 비트를 절대 만들지 않는다', ...);        // 스펙 5.6
  test('BTN.RUN 추가 후에도 Task 2 결정론 테스트 통과', ...);
  ```
- [ ] **Step 2~4:** 실패 확인 → 구현 → 통과 확인. 설정 값은 `localStorage`에 try/catch로 저장.
- [ ] **Step 5:** 커밋 `feat: gamepad and optional tilt mode`
- [ ] **Step 6:** 사용자에게 1차 완료 보고(테스트 결과 표, 클리어 녹화, 남은 조정 수치 목록) 후 2차 계획(Android 포장)으로.
