# 3라운드 구현 계획

설계: `docs/superpowers/specs/2026-11-27-round3-features-design.md`

## 공통

- 모든 Task는 TDD로 진행한다: 테스트 작성 → 실패 확인 → 구현 → `npm test` 전체 통과 → 커밋·푸시.
- 강제 푸시와 이력 변경은 하지 않는다.
- 단위 테스트는 `tests/fixtures/mini.json` 기반이다. 필요하면 작은 스테이지 객체를 테스트 안에서 만든다.
- 기능마다 `worldHash` 테스트를 둔다: 새 상태 값이 다르면 해시도 달라야 한다.
- 시작 전에 기준값을 잰다: `node tools/botrate.mjs > out/botrate-before.txt` (30시드, 현재 HEAD)

## Task 1. 방탄 공통 구조 (기능 1·5의 바탕)

- 파일: `constants.js`(`ARMOR_TICKS=1800`, `SCORE.hidden`), `player.js`(`armorT`, `armorItem`), `combat.js`(총알 판정), `world.js`
- 테스트 `tests/sim/armor.test.js`:
  - `armorT>0`이면 맞을 총알이 사라지고 플레이어는 살며, 시간은 줄어든다.
  - `armorItem`은 1발을 막고 사라진다.
  - 둘 다 있으면 시간 방탄이 막고 아이템은 남는다.
  - 엎드려 피한 총알은 아이템을 쓰지 않는다.
  - 깔림은 막지 못한다.
  - `armorT`는 1800틱 뒤 0이 된다.
  - 죽으면 둘 다 꺼진다.
  - 값은 해시에 들어간다.
- 구현: `stepBullets`의 `playerHitBy` 분기에서 막기, `armorBlock` 이벤트. `stepPlayer`에서 `armorT` 감소. `loseLife`에서 초기화.

## Task 2. 히든문 (기능 1)

- 파일: `building.js`(문 종류 `hidden`, 그 층에 전등이 있어야 함), `world.js`(`revealed`), `combat.js`(`stepLights`에서 드러내기), `docs.js`(들어가기), `score.js`
- 테스트 `tests/sim/hidden-door.test.js`:
  - 전등이 없는 층에 히든문을 두면 빌딩 검증 오류
  - 드러나기 전에는 ▲로 들어갈 수 없다.
  - 그 층 전등이 떨어지면 `revealed`, `hiddenReveal` 이벤트
  - 3초 뒤 불이 돌아와도 계속 드러나 있다.
  - 들어가면 `armorT=1800`, 점수 +1000, 문서 수는 그대로, 두 번은 못 들어간다.
  - 해시 포함
- 렌더(`view.js`, `theme.js`의 `hiddenDoor` 색, `en.json`의 `hud.armor`):
  - 드러난 문은 어두운 층 띠 위에 그린다.
  - HUD에 방탄 남은 초를 표시하고, 5초 이하면 깜박인다. 캐릭터에 빛 테두리를 그린다.
- 렌더 테스트: 드러나기 전에는 문 색이 안 그려지고, 드러난 뒤 dark/light 두 테마에서 어두운 층에서도 그려진다. HUD 글자와 깜박임 확인.
- 커밋: `feat: hidden doors revealed by shooting out the light (30 s armor)`

## Task 3. 바닥 아이템 (기능 5)

- 파일: `src/sim/items.js`(새로 만듦: `ITEM_KINDS` 표, `createItems`, `stepItems`), `building.js`(`items` 검증: 통로 칸과 호출 범위 밖), `world.js`, `step`에서 `stepItems` 호출
- 테스트 `tests/sim/items.test.js`:
  - 호출 범위 안이나 통로 칸에 두면 검증 오류
  - 걷기·서기로는 못 줍고 엎드리면 줍는다(40px 안).
  - 이미 갖고 있으면 줍지 않고 남는다.
  - 죽어도 주운 아이템은 다시 생기지 않는다.
  - 엘리베이터 안에서는 못 줍는다.
  - 모르는 종류는 오류
  - 해시 포함
- 렌더: 바닥 아이템(방패 모양 + 은은한 빛), 보유 표시(가슴 방패, HUD 아이콘)
- 커밋: `feat: floor items, first kind armor (blocks one shot, picked up by ducking)`

## Task 4. 파란 문 봉쇄 (기능 4)

- 파일: `docs.js`(`tryEnterDoor`가 파란 문도 처리), `enemy.js`(생성 후보에서 `sealed` 빼기), `world.js`(`sealed:false`), `constants.js`(`SCORE.seal=200`)
- 테스트 `tests/sim/seal.test.js`:
  - ▲로 들어가면 30틱 `door` 상태, 나오면 봉쇄
  - 봉쇄된 문에서는 적이 안 나온다(긴 실행).
  - 적이 `emerge` 중이면 들어갈 수 없다.
  - 봉쇄된 문에는 다시 못 들어간다.
  - 재시작 뒤에도 봉쇄 유지
  - 모든 파란 문이 봉쇄되면 생성이 오류 없이 건너뛰어진다.
  - 해시 포함
- 렌더: X자 철판과 자물쇠, 회청색
- 커밋: `feat: seal a blue door by going through it`

## Task 5. 호출 화살표 (기능 3)

- 파일: `player.js`(호출 시 `el.call.btn` 기록. 규칙은 그대로), `view.js`(`drawCallArrows`), `theme.js`(`call.arrowDim`, `arrowLit`, `arrowRefused`)
- 테스트:
  - sim: ▲로 부르면 `btn='up'`, ▼면 `'down'`. 호출 결과(수락·거절·도착)는 바뀌지 않는다. 기존 호출 테스트가 모두 통과해야 한다.
  - 렌더:
    - 수동·화물 통로가 서는 층에만 화살표를 그리고, 자동 통로는 그리지 않는다.
    - 누른 방향은 밝은색, 거절 중에는 빨간색
    - 호출 패널 사각형과 화살표가 겹치지 않는다.
- 커밋: `feat(gfx): glowing call arrows beside manual and cargo shafts`

## Task 6. 자동 엘리베이터 대기 (기능 2)와 스테이지 데이터

- `make-stages.mjs`에 들어갈 내용:
  - 통로 범위 연장(설계 3절 표)
  - 히든문 1개
  - 아이템 1~2개
  - stage01에 아이템을 넣을지는 승인 결과에 따른다(손으로 수정).
- `stages.test.js`:
  - 모든 스테이지에서 자동 없이 모든 층에 갈 수 있다(목표가 승인되면).
  - stage02~10은 히든문이 1개이고 그 층에 전등이 있다.
  - 아이템 위치 규칙
- `node tools/autowait.mjs`로 전후 표를 만든다.
- 커밋: `feat: stages — no floor gated behind an auto car; hidden doors and items placed`

## Task 7. 마무리

- 스틸: `tools/stills.mjs --round3`
  - 히든문: 어두울 때, 드러난 뒤 × dark/light
  - 방탄 HUD와 깜박임, 바닥 아이템과 보유 표시, 봉쇄된 문
  - 호출 화살표: 평소·누름·거절
- 봇 비교:
  - 변경 후(봇 그대로) → `out/botrate-after.txt`
  - 봇이 아이템을 줍고 파란 문을 봉쇄하게 고친 버전 → 따로 표시
  - 클리어율 변화를 통로 변경 효과와 봇이 새 기능을 몰라서 생기는 차이로 나눠 적는다.
- APK 빌드 → `adb -s 38cb7631 install -r` → 실행·logcat 확인, 직접 확인할 목록 작성
- CLAUDE.md 갱신:
  - Android 경로를 실제 값으로: `D:\Android\Sdk`, `D:\Android\Jdk\temurin-21\jdk-21.0.12.1+1`, `C:\Users\hissh\.bubblewrap\android_sdk\platform-tools\adb.exe`, `%LOCALAPPDATA%\Android\Sdk`
  - 전체 화면 항목 정리("완료"와 "안 한 것" 중복)
  - 새 기능·도구 기록
