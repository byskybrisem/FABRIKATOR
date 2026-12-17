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
3. **[2026-12-02] WebGL harness is an optional local visual tool, not CI**
   Do instead: for screenshots run `CHROME_PATH=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome npm run test:scene` (qa/scene/); real verification = `npm test` + iOS simulator/Maestro. SwiftShader FPS is never device FPS.
4. **[2026-12-01] three r187 GPU leak checks**
   Do instead: dispose `shadow.map.depthTexture` explicitly; expect 1 leftover texture on PBR tiers (shared DFG LUT, module-level), 0 on LOW.
5. **[2026-12-01] Lint baseline now 0 errors, 1 warning (workshop.ts unused disable, left for PR #11)**
   Do instead: run eslint-config-expo 58 from scratch install (`eslint -c <scratch>/eslint.config.cjs app src`); keep 0 errors.
6. **[2026-12-01] RN screens are verified in a react-native-web preview, not only tsc**
   Do instead: `npm i --no-save react-native-web react-dom@19.3.0 @expo/metro-runtime`, add "web" to app.json platforms LOCALLY (app.config.js is ignored by `expo start`), never commit it (`git add -A -- . ':!app.json'`), serve via COOP/COEP proxy for expo-sqlite web; drive with testIDs.
7. **[2026-12-01] No web version: web tests removed, Pages hosts only gizlilik/destek**
   Do instead: never add web-demo tests or web preview work; CI keeps typecheck, tests, expo export, 3D scene (engine) test, iOS simulator.

8. **[2026-12-05] Save migration fixtures must come from the OLD code, not hand-written JSON**
   Do instead: `git worktree add <scratchpad>/main-wt <old-sha>`, import `<wt>/src/store.ts` in a node script, play real commands, dump factory_save/log/checkpoint to `tests/fixtures/*.json` (see tests/fixtures/v110-saves.json).
9. **[2026-12-05] Production network: one ledger, many stores**
   Do instead: every new value holder must be added to `assets()` (workshop.ts) and validated in `validateNet`; route stock access through engine `take/put/goodsRef/shipGoods`, never mutate `g.net.stock` from UI or scene.

10. **[2026-12-05] Gated rules: one block function, bots defer instead of waiting**
   Do instead: put each unlock rule in one engine function (`lineBuyBlock`, `tierBlock`) used by the command, the UI lock text and the sim bots; a bot step blocked by a slow gate (experience) goes to the end of its step list, never `return`s forever (two stalls found: line step before experience, tier step for an unbuilt line).

11. **[2026-12-05] iOS signing: EAS non-interactive uses only the bound cert; p12 must be macOS-readable**
   Do instead: never create certs per build (Apple 409). `scripts/ios_signing.py ensure` binds an existing EAS cert to FABRIKATOR only and re-packs OpenSSL 3 p12 (PBES2/SHA-256 MAC → "could not verify the PKCS#12 MAC" on the EAS Mac) as SHA-1 MAC + 3DES in memory. Diagnose a failed build with `inspect` + `build_id` (no rebuild). EAS GraphQL needs a non-default User-Agent (Cloudflare 1010). Repo is public: Actions logs must not print names/cert holders.

12. **[2026-12-06] Sub-agent model must come from its own transcript, not meta.json**
   Do instead: `python3 ~/ai-brain/nexus/tools/agent_models.py ~/.claude/projects/<proj>/<session>` (requested vs actual model/effort/tokens); after NEXUS changes re-sync `.claude/hooks/nexus-telemetry.py` and check with `--check-vendored`. meta.json `pickedEffortModel` is the parent's model.

## 3D Asset Pipeline
1. **[2026-12-02] Blender is available as pip `bpy==5.3.0` (Python 3.13), headless**
   Do instead: venv in scratchpad, `pip install bpy==5.3.0`; build with `python scripts/blender/build.py <pack> --previews`, then `node scripts/assets/pack.mjs` and `node scripts/assets/manifest.mjs`. GLBs are local (gitignored); commit FBM1 `src/engine/models/data/*.ts`.
2. **[2026-12-02] Blender -> game axes: Blender +y = engine -z; camera sees -y/+x sides**
   Do instead: back walls at Blender +y/-x; markers' local +X = facing; animated node behaviour comes from name suffix (scripts/blender/README.md).
3. **[2026-12-02] three GLTFLoader strips dots from node names**
   Do instead: read GLB JSON directly (pack.mjs `readGLB`) when node names carry meaning.
4. **[2026-12-02] Scene must still sleep when idle**
   Do instead: idle workers use clip "idle" (doesn't wake loop); only running/done/broken phases return true from update.

5. **[2026-12-06] Product models: visual QA is the acceptance test**
   Do instead: per-id models in `src/engine/models/products/<branch>.ts` (stage base automatic, ≤1 m, ≤60 parts, ≤4000 verts); `npm run build:scene` then `PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs node scripts/render-catalog.mjs [branch]` and LOOK at qa/model-catalog; thumbnails `scripts/render-thumbs.mjs net`. Stage detection uses part tags, never colours (catalog colours collide).

6. **[2026-12-06] Worker FK sign convention: character faces +z, X angles used as-is**
   Do instead: in `pose()` thigh/upperarm negative = forward, forearm negative = elbow flex, shin positive = knee bend, torso/head positive = lean forward; verify every clip in a SIDE view (iso hides reversed knees). Local catalog = untracked `scene-harness/workers.*` page.

## Shell & Command Reliability
1. **[2026-12-02] Python string surgery: `s.index(x)` finds the first match anywhere**
   Do instead: `s.index(x, start)` after the anchor; assert `old in s` before replace (empty old_str inserts everywhere).
2. **[2026-12-02] Maestro iOS: tap after scrollUntilVisible can land on the tab bar**
   Do instead: always `centerElement: true`; wait for target screen testID after each tap; avoid openLink (iOS confirm sheet) and hideKeyboard/inputText; take diagnostic screenshots before guessing.
3. **[2026-12-01] Node playwright is global, not in repo**
   Do instead: import from `/opt/node-tools/node_modules/playwright/index.mjs`; Python tests use `pip install playwright==1.62.0` + `CHROME_PATH`.
4. **[2026-12-01] iOS simulator destination by model name fails on CI runners**
   Do instead: `xcodebuild -sdk iphonesimulator -destination 'generic/platform=iOS Simulator'`, then install on first available iPhone UDID.

5. **[2026-12-06] Maestro: taps on live screens (countdown, 3D scene) wait for a settle that never comes**
   Do instead: `waitToSettleTimeoutMs: 500` on taps whose next assertion races real-time game state (60 s batch → `stage-running`); slow macOS runners made `tapOn tab-index` take 52 s and the batch finished first.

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

6. **[2026-12-05] Parallel Sonnet `uygulayici` agents need disjoint file sets**
   Do instead: list allowed files per agent in the prompt (UI / tests / balance / visuals); shared files (tr.ts, components.tsx) owned by exactly one agent; review with `git diff` before commit.

7. **[2026-12-09] LiveOps sınırları tek kaynaktan**
   Do instead: uzaktan ayarlanabilir her değer `src/liveops/schema.ts` LIMITS ile hem Worker hem istemcide doğrulanır; motor çarpanı yalnız kullanım anında (`src/liveops/effective.ts`), kayda yazılmaz; gösterilen tutar motorun tahsil ettiğiyle aynı yardımcıdan gelmeli (`tests/liveops-display.test.mjs`).
8. **[2026-12-09] Cloudflare ücretsiz plan: okuma/yazma bütçesi tasarım kısıtıdır**
   Do instead: panel sorgularını oyuncu sayısıyla büyütme (kapanmış günler özet tablosundan), ingest tek D1 `batch` ve MAX upsert; Worker testleri `tests/fixtures/live-server-harness.mjs` (node:sqlite D1 shim) ile, gerçek çalışma `wrangler dev --local --test-scheduled`.

## User Directives
1. **[2026-12-02] Mobile only (iOS + Android); no web game work**
   Do instead: never build/extend web-only render or browser tests in required CI; keep `npm test` (engine/economy/3D logic), iOS simulator + Maestro, Android export, Pages (gizlilik/destek). No periodic CI polling: wait for PR events.
2. **[2026-12-01] Times to the user in Turkey time (Europe/Istanbul, UTC+3)**
   Do instead: convert every clock time (CI ETA, check-ins) to TSİ before reporting; never show UTC.
3. **[2026-12-01] Work autonomously per phase, no routine approvals; stop at phase end**
   Do instead: finish, PR, verify CI, merge own work; never start next phase unasked; no force push.
4. **[2026-12-01] Concurrent Codex work on `feat/production-tycoon` (PR #11)**
   Do instead: don't merge or overwrite it; keep own changes additive and on own branch.

- Kurumsal denge: doğrusal "zamanla değer artışı" olan pasif varlık (arsa) risksiz al-tut-sat döngüsü yaratır; getiri/dönem üretim yatırımının geç oyun getirisinin altında kalmalı. `empire-balance.mjs --plan=...` tam raporun üstüne yazar: önce `qa/empire-simulation.*` yedeklenmeli (`--quick` yazmaz).
- ios-scene ekran görüntüleri: bulut oturumunda artifact zip indirmesi (blob depolama) proxy'de engelli olabilir. `ios-scene.yml` elle tetiklerken `inputs[print_shots]=ad1,ad2` ver; görüntüler küçültülmüş JPEG base64 olarak iş günlüğüne basılır (`SHOT ad BEGIN/END`), günlük `gh api .../actions/jobs/<id>/logs` ile alınıp çözülür.
- Maestro: rehber paneli (TutorialCoach) ekranın altını örter; alttaki sekme/düğmeye dokunmadan önce `tutorial-skip` (optional) ile kapat. Kart `View` testID'si iOS'ta görünmeyebilir; düğme testID'sini hedefle.
- 2026-12-17: Bulut oturumunda Playwright Chromium indirilemedi (proxy); ürün ikonları için /tmp/bpyenv Blender ile parts.json'dan çizmek işe yaradı (Cycles, ortografik, yön 1/0.82/1, gölge yakalayıcı zemin).
