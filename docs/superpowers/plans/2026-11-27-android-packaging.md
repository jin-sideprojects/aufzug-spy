# 2차 계획: Capacitor Android 포장 + 태블릿 실기 테스트

**Goal:** 웹 게임(dist/)을 Capacitor로 Android 앱에 담아 디버그 APK를 만들고, 실제 태블릿에서 조작감·성능·화면 배치를 확인한다.
**Spec:** `docs/superpowers/specs/2026-11-27-stickman-elevator-spy-design.md` (4장 구성, 5.5 화면, 5.6 조작)

## 확인된 환경 (2026-11-27)
| 항목 | 위치/버전 | 비고 |
|---|---|---|
| Android SDK (빌드용) | `D:\Android\Sdk` | platforms android-36, android-37.0 / build-tools 35·36·37 / platform-tools / cmdline-tools 22.0 / 라이선스 있음 |
| Bubblewrap SDK | `C:\Users\hissh\.bubblewrap\android_sdk` | platforms android-36, build-tools 35.0.0·36.1.0, adb 37.0.3. 기기 연결용 adb로 사용 |
| Android Studio 설정상 SDK | `%LOCALAPPDATA%\Android\Sdk` | **폴더 없음**(Studio 첫 실행 설정에서 SDK를 받지 않음). Studio에서 쓰려면 SDK 위치를 `D:\Android\Sdk`로 바꾸면 됨 |
| JDK | `D:\Android\Jdk\temurin-21\jdk-21.0.12.1+1` (Temurin 21.0.12) | **Capacitor 8은 Java 21 필요**(capacitor-android의 source/targetCompatibility 21). PATH의 Java 17(Adoptium)로는 빌드 불가 |
| Capacitor | 8.6.3 (core/android/cli) | Node ≥22 필요(이 PC 24.14) |

## Tasks
1. Capacitor 추가: `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` 8.6.3, `capacitor.config.json`(appId `com.jinsideprojects.aufzugspy`, webDir `dist`), `npx cap add android`.
2. Android 설정: 세로 고정(portrait), `android/local.properties`에 `sdk.dir=D:/Android/Sdk`(git 제외, 역슬래시 하나는 이스케이프돼서 빌드가 깨지므로 슬래시 사용), 빌드 스크립트 `tools/android-build.ps1`이 이 셸에만 `JAVA_HOME=temurin-21`을 설정(전역 환경 변수 변경 없음).
3. 디버그 APK: `npm run build && npx cap sync android && gradlew assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk`.
4. 실기(사용자 허락 시): `adb install -r`, 실행, `adb logcat`으로 오류 확인.
5. 실기 체크리스트: 터치 지연·멀티터치(▲+쏘기), 버튼이 제스처 바에 가리지 않는지(safe-area 값), 60fps 유지(긴 플레이), 백그라운드 복귀 시 일시정지, 기울기 권한(WebView), 블루투스 게임패드 인식, 화면 회전 고정.
6. 결과를 CLAUDE.md에 반영, 남은 문제는 3차 계획 입력으로.

## 하지 않는 것
릴리스 서명, Play 업로드, 결제·Play 게임즈 플러그인(5차·4차).

## 진행 상황 (2026-11-27)
- Task 1~3 완료: 디버그 APK 빌드 성공(`app-debug.apk` 4.2MB, Gradle 40초).
- Task 4 대기: 태블릿이 `adb devices`에 `device`로 나오지 않음(목록에는 `emulator-5562 offline`만).
- 미완: 상태바 숨김(전체 화면)은 아직 안 함.
