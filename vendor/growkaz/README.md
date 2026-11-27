# vendor/growkaz — GrowKaz Stickman Studio 엔진 복사본

- 원본: `D:\3d-video-studio\growkaz-stickman-studio\engine\` (읽기 전용, 수정하지 않음)
- 복사 날짜: 2026-11-27 (`cp -p`, 바이트 동일 — sha1 일치 확인)

| 파일 | 원본 수정 시각 (stat) | 크기 | 왜 필요한가 |
|---|---|---|---|
| `rig2d.js` | 2026-11-07 19:58:29.430 +0100 | 29070 | 졸라맨 리그(포즈, 걷기 주기, 얼굴, 옷) |
| `core.js` | 2026-11-07 19:58:29.431 +0100 | 10178 | rig2d가 의존(그리기 기본 함수, 색, `S()` 스타일) |
| `styles.js` | 2026-11-08 14:28:55.898 +0100 | 8649 | core.js가 import (pop 스타일 색) |
| `fx2d.js` | 2026-11-07 19:58:29.443 +0100 | 16539 | 문·조명 등 배경 소품 (Task 5 이후 사용 예정) |

`player.js`(영상 프레임 렌더러, DOM/fetch/location 의존)와 `ui2d.js`, `three-kit.js`는 복사하지 않았다.

## 고친 내용

**없음.** 복사본은 원본과 바이트 동일하다. 게임용 차이는 전부 `src/render/stickman.js` 어댑터에서 처리한다.

- 시간: 리그의 `posesAt(t)`, `breathe(t)`는 샷 시작 기준 시간을 쓰지만 어댑터는 이것들을 쓰지 않는다. 걷기/달리기는 원래부터 `walkPose(phase)`로 위상을 받는다. 어댑터는 호출하는 쪽이 넘긴 `phase`(0~1)만으로 포즈를 계산한다.
- 전역 상태: `core.js`의 `E.style`(`S()`)이 전역이다. 어댑터가 처음 그릴 때 `setStyle('pop')`을 한 번 부른다. `E.W/E.H`는 `blurLayer`/`veil` 같은 화면 전체 함수에서만 쓰여 졸라맨 그리기와 무관하다.
- DOM: `rig2d.js`는 DOM을 쓰지 않는다. `core.js`의 `blurLayer`만 `document`를 쓰고, 어댑터는 이를 부르지 않는다. 그래서 Node(Vitest)에서 가짜 ctx로 테스트할 수 있다.

## 원본을 다시 가져올 때

원본이 바뀌었으면 위 표의 stat을 새로 적고, `npm test`로 어댑터 테스트가 통과하는지 확인한다.
