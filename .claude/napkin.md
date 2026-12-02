# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-01] Graphics must stay optional to the economy**
   Do instead: engine reads `snapshot(g)` / `GameEventBus` only; never call `advance`/`apply` from `src/engine` or `src/scene`. Run `npm test` (economy + events) after any scene change.
2. **[2026-12-01] Node tests import `.ts` directly (type stripping)**
   Do instead: in files reachable from tests use `.ts` import suffixes, `import type`, no enums, no constructor parameter properties.
3. **[2026-12-01] Verify the 3D scene in real WebGL, not just unit tests**
   Do instead: `CHROME_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run test:scene`; screenshots land in `qa/scene/`. FPS there is SwiftShader (software), never report it as device FPS.
4. **[2026-12-01] three r187 GPU leak checks**
   Do instead: dispose `shadow.map.depthTexture` explicitly; expect 1 leftover texture on PBR tiers (shared DFG LUT, module-level), 0 on LOW.
5. **[2026-12-01] Lint baseline now 0 errors, 1 warning (workshop.ts unused disable, left for PR #11)**
   Do instead: run eslint-config-expo 58 from scratch install (`eslint -c <scratch>/eslint.config.cjs app src`); keep 0 errors.
6. **[2026-12-01] RN screens are verified in a react-native-web preview, not only tsc**
   Do instead: `npm i --no-save react-native-web react-dom@19.3.0 @expo/metro-runtime`, add "web" to app.json platforms LOCALLY (app.config.js is ignored by `expo start`), never commit it (`git add -A -- . ':!app.json'`), serve via COOP/COEP proxy for expo-sqlite web; drive with testIDs.
7. **[2026-12-01] No web version: web tests removed, Pages hosts only gizlilik/destek**
   Do instead: never add web-demo tests or web preview work; CI keeps typecheck, tests, expo export, 3D scene (engine) test, iOS simulator.

## Shell & Command Reliability
1. **[2026-12-02] Maestro iOS: tap after scrollUntilVisible can land on the tab bar**
   Do instead: always `centerElement: true`; wait for target screen testID after each tap; avoid openLink (iOS confirm sheet) and hideKeyboard/inputText; take diagnostic screenshots before guessing.
2. **[2026-12-01] Node playwright is global, not in repo**
   Do instead: import from `/opt/node-tools/node_modules/playwright/index.mjs`; Python tests use `pip install playwright==1.62.0` + `CHROME_PATH`.
3. **[2026-12-01] iOS simulator destination by model name fails on CI runners**
   Do instead: `xcodebuild -sdk iphonesimulator -destination 'generic/platform=iOS Simulator'`, then install on first available iPhone UDID.

## Domain Behavior Guardrails
1. **[2026-12-01] expo-router 58: `href: null` makes a tab route unreachable (hidden: true)**
   Do instead: register sub-screens as plain `Tabs.Screen`; custom `GameTabBar` draws only the 5 main tabs; map parents in `TabBar.PARENT`.
2. **[2026-12-01] UI must use `src/design/*`; buttons return execute() result**
   Do instead: `GameButton onPress={() => execute(...)}`; `locked="reason"` instead of bare disabled; strings in `src/i18n/tr.ts`.
3. **[2026-12-01] Ortho camera: PointsMaterial size is pixels**
   Do instead: `sizeAttenuation: false`, size ≈ 6 × pixelRatio.
4. **[2026-12-01] expo-gl context patch**
   Do instead: forward only `UNPACK_FLIP_Y_WEBGL` in `gl.pixelStorei`; use DataTexture for procedural textures (no image loaders).
5. **[2026-12-01] Breakdown/research fields only exist in PR #11 (`plants.wear`, `technology`)**
   Do instead: read them optionally via `plantsOf(g)`; workshop line on main has no wear.

## User Directives
1. **[2026-12-01] Times to the user in Turkey time (Europe/Istanbul, UTC+3)**
   Do instead: convert every clock time (CI ETA, check-ins) to TSİ before reporting; never show UTC.
2. **[2026-12-01] Work autonomously per phase, no routine approvals; stop at phase end**
   Do instead: finish, PR, verify CI, merge own work; never start next phase unasked; no force push.
3. **[2026-12-01] Concurrent Codex work on `feat/production-tycoon` (PR #11)**
   Do instead: don't merge or overwrite it; keep own changes additive and on own branch.
