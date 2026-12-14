# Status & Handoff: Ambitious Vertical Platforms ("Skyward Village")

## Metadata
- **Date**: 2026-12-14
- **Original Request**: `/vibe-feature I'd like peasants to be much more ambitious with the use of the platforms. they should use them to make use of the available vertical space.`
- **Branch**: `feat/ambitious-platforms`
- **Worktree Path**: `/Users/egecan/Code/pleasand-ambitious-platforms`
- **Base Commit**: `1c9c650dbd61b88e757d2139d3c5526fff8ec54d` (`origin/master`)
- **Main Checkout**: `/Users/egecan/Code/pleasand` (untouched)
- **Plan File**: `docs/ambitious-platforms-plan.md` (exact copy of the latest revised plan from scratch)

---

## Agreed Four Evaluation Criteria (User-Approved)
1. **Vertical Ambition & Skyline Use** — In hands-off runs across multiple seeds (as well as cursor-assisted starts), villages discover platforms earlier and more naturally rather than only in last-resort crowding, proactively grow multi-tier structures deep into the available sky (stacking floors, branching upper-level streets/sky-bridges, and putting homes, stores, and aerial activity at multiple elevations), and leave a visibly rich, multi-story skyline instead of hugging the valley floor.
2. **Lived-In Utility & Peasant Flow** — Upper platforms are actively used, not empty scaffolding: peasants reliably climb to build, stock, inhabit, and commute across multi-tier decks and sky-bridges, finish high-altitude projects without starving or looping on ladders, and get to beds, food, work, and back down safely without getting stranded or taking fatal falls.
3. **Architectural Readability & Pleasand Consistency** — Multi-tier decks, trestle supports, ladders, and sky-bridges look structurally grounded and readable at both one-screen and wide-valley widths (no floating orphan rungs, no colliding with roofs/wonders/furnaces/lanterns, clear CURSOR cards/actions, and fitting dialogue/achievements), and hold up cleanly under fire, rain, repairs, the Hand, and save/reload.
4. **Simulation Integrity & Verification** — Full test suite, WASM tests, harness invariants, `typecheck`, and production build pass with zero regressions to pre-platform pacing or existing platform/loft tests, backed by new automated tests and multi-seed headless soak checks verifying vertical growth with zero stuck peasants or resource/accounting bugs.

---

## Baseline Measurements (50,000 ticks, `272`w headless harness)
| Seed | Pop | `know.masonry` | `know.storey` | `know.deck` | Houses | Storeys | Decks | Lofts | Min Row (`P`) | Max Floor | Summit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 8 | true | true | false | 5 | 2 | 0 | 0 | — | 0 | false |
| 3 | 8 | true | false | false | 5 | 0 | 0 | 0 | — | 0 | false |
| 7 | 8 | true | true | true | 5 | 2 | 2 | 0 | 117 | 1 | false |
| 11 | 8 | true | true | true | 5 | 0 | 2 | 1 | 109 | 2 | false |

---

## What Happened Until Now (Workflow Progress & Review Log)

### Completed Steps
1. **Criteria agreed**: User approved all four proposed criteria.
2. **Worktree isolated**: Created `feat/ambitious-platforms` at `/Users/egecan/Code/pleasand-ambitious-platforms` from `origin/master` (`1c9c650`). Copied gitignored `node_modules/` and `simwasm-bin.js`; verified `npm run typecheck` passes cleanly on base.
3. **Deep codebase analysis & baseline run**: Audited `platforms.ts`, `lofts.ts`, `storeys.ts`, `build.ts`, `cursor.ts`, `paths.ts`, `peasants.ts`, `hand.ts`, `tidy.ts`, `save.ts`, `ideas.ts`, `world.ts`, `harness/`, and `test/{platforms,lofts,storeys,hand,wasm,run}.js`.
4. **Iterative independent plan evaluation**: Ran fresh, read-only independent evaluator subagents against the real codebase and revised the plan after every round to eliminate real code-level bugs before writing production code.

### Independent Plan Evaluation History
*(Scores are `[Ambition, Flow, Consistency, Integrity]` out of 10)*

| Round | Model | Scores | Key Code-Verified Findings Fixed After Round |
|---|---|---|---|
| R1 | inherit | `6 / 5 / 6 / 7` | `plSomewhere` homeless-only scan; `plCommit` dropping deck-supported trestle legs; `joins[0]` on bridges breaking `plNext`/`plStreet`; impassable hatch-end bridges; standing bridge `jl` capping towers (`P = Math.max`); `pDropBad` 15% + `ropeCD` fall hole; Sky Garden glass/stone stall; `loftDraw` skipping bridges; `cursor.ts:290` raze wording. |
| R2 | inherit | `6 / 7 / 7 / 7` | `test/storeys.js:226` hut-counting regression (`realHouses`); `loftExpand` vs `plAmbition` starvation (`loftFinish` cooldown, trunk-only `loftExpand`); `plUpperJoin` switchback/overhead `xd` block & `P >= D.P`; routed-peasant fallthrough in `pStepX`; `k.fromGarden` dispatch hooks; persisting `s.jl`; `loftSupplied` garden message; `sNoPane` `e.a = 0` & `s.stock.glass` guard. |
| R3 | inherit | `7 / 7.5 / 8.5 / 8.5` | `loftHome` permanently disabled by `skyBridge`; twin-tower ladder parity (`r.d === -base.d`) & ordering Tower 2 before flank fill; `plUpperClear` loft flat-roof clearance mismatch; `pStepX` standalone `if` for failed `leap`/`abseil`/`swing`; `plRouteSound` orphan termination; `sStep` non-hut house guard; shared `plFindBridge`. |
| R4 | inherit | `8 / 7.5 / 8.5 / 8` | `navSides`/`navSidesQ`/`pathDropOk` `NAV_DROP` bypassing fall safety on routed descents (added `g.know.deck` dry-drop `<= 34` cap); `pStepX` pre-deck determinism gate (`test/hand.js:76`); twin-tower ladder-side placement (`base.d`) so both towers broaden outward (`W = 19`) and bridge inward; `PL_PH_TOP` corbels; `plFindWing` + `sky-wing` CURSOR plumbing; `loftFree` `fromGarden` exclusivity. |
| R5 | inherit | `7 / 8 / 8 / 8` | Upper Wings capping Tower 2 vertical shaft (`plUpperClear` distinct-trunk `hx0-4..hx0+14` protection + outward `plGrow === -rootBase.d`); `plUpperClear` scoping `req = 18` to house footprint so uneven-terrain L2 bridges clear outside ladders; `pathDropOk` using `navStand === 2`; `plRouteSound` handling `skyBridge`; corbel guard on both `P+1` & `P+2`; `pDropBad` bottom-of-map edge; `fromGarden` before `loftField`. |
| R6 | inherit | `8 / 8.5 / 9 / 8.5` | Floor-3 Sky Wing leg cliff (`PL_UPPER_LEG = 44` for `deckOk = true` + dynamic `e.rd`); `plAmbition` broadening on `plStreet` tail (`st[st.length - 1]`); twin-tower elevation leveling (`Pmax = base.P`); `pathGo` horizontal Floor-5-to-Floor-5 12k budget at both calls (`paths.ts:609, 612`); explicit `plRootBase` definition; `bGoingUp`/`roofgarden` guard in `plAmbition`. |
| R7 | inherit | `9 / 8.5 / 9 / 8.5` | Downward `+2`/`+3` step-riser `B_REACH_DOWN = 2` build deadlock (`e.rd` on `r.rise`, near deck cells, and hanging `jl` landings); transitive `plHeldAncestor`; persistent `k.longTrip` on `fromGarden`; unsown roof-garden `farm` guard; `p && !p.wspark` in `sFinish`; `W = 19/23` preference in Step 2. |
| R8 | inherit | `9 / 8 / 9 / 9` | `bTaskHome` (`1500` -> `3600`) & `pTask` (`900` -> `2400`) high-altitude timeouts; `1088`w scoped glass counting + `noGlass` fallback; mid-span bridge pier `<= PL_SPAN` span constraint; `loftDraw` guard order (`handH/handD/!(done||repair)` before `skyBridge`); atomic orphan cascade reset in `plStep`; preferring wood-carrying builders. |
| R9 | inherit | `9 / 8 / 9 / 8` | `pathGo` preserving `NAV_CAP = 4000` (not `8000`) and null-guarding `here`; per-site local glass/stone checks in `sNoPane`/`plStep`/`plCommit` for `1088`w; `plUnder` excluding `skyBridge` & `level > 1`; `plRouteSound` on street tail; `pFoodTask` vertical `far = 160`; `s.jl` fire tracking. |
| R10 | inherit | *Errored (`429`)* | Quota reached (`RESOURCE_EXHAUSTED`) on inherit model; switched to Pro model for subsequent independent evaluations. |
| Pro R1 | pro | `7.5 / 6.5 / 8 / 8` | Matching `sGlassForSite`/`plStoneForSite` to `bSiteDistance` + `LOFT_NEAR`; Wing-loft `loftRun`/`loftWheel`/`loftService` design; raising `pReachFood`/`pFieldFood` to `12000`; idle-village wood threshold & `1088`w tower-3 ordering; `plJoinAt` setting `parentP`; `loftCrumble` shattering static `MAT.GLASS`; `gap >= 7` for outside ladders; `pLeg` in `loftGather`. |
| Pro R2 | pro | `8 / 7 / 8 / 8` | Separating shaft-local `loftWheel` (for `SUPPER` & bunting) from tower-wide `plRootWheel` (for 2x speed, wheel spin, `ROOM SERVICE`); `build.ts:986` respecting `stone` lofts; 4-cell `navDeepWater` for `NAV_DROP > 34`; `plSpareBoards` winter-log reserve + valley-wide `plHasTimber`; `onHouses` DAG protection (`plCarries`, `handCan`, `curRaze`); `plRouteSound` requiring `lad >= 0` & cascading ladderless `B1_ext`; `tCanGet`/`loftBank` 12k caps. |
| Pro R3 | pro | `8 / 8 / 8 / 8` | Scoping `bHousePlan:671` & `build.ts:986` for sky houses (`s.kind === "house" && s.deck`); `B_AMT[MAT.BRICK] = 0.5` pile check; `plHasDependentDeck` walking `sStack(g, s)` to close `curRaze(H) -> curRaze(S1)` cascade bypass; `plUpperClear` comparing against `h.y0`/bell/roofgarden top; `navHeapI`/`navHeapF` dynamic resize for `12000`; wide-valley `plDeckBusy`; full `./scripts/verify.sh` gate. |
| Pro R4 | pro | `8 / 7 / 8 / 8` | Latching persistent `k.longTrip` on `"eat"`/`"chop"` in `pTask:2840`; splitting `plStep` into Pass 1 (orphan cascade) + Pass 2 (maintenance); guarding `plReady`'s `noStoreyT` fast-path on `realHouses >= 1 || hasStorey`; elevated deck-house flood bailing (`sGardyloo`); `storey`-on-deck `highHome` in `bTaskSleep`/`bTaskHome`/`bHide`; `tradeLoose` in `plSpareBoards`; traversal cap `64`. |
| Pro R5 | pro | `8 / 7 / 8 / 8` | Fixing `sGardyloo` `NaN` crash on `house && deck` (`plOpenBailEdge`); locking `plStep` Pass 2 to **backward** iteration (`test/lofts.js:97`); preventing `B_NOSTONE` race against `stone` lofts + explicit `bUnglass`; outward wing guard in `plFindJoin(..., true)`; claiming vacant Sky Homes in `bPick`; save-safe `g.plTimberT`/`g.plTimberOk`; extending `harness/soak.js` invariants. |
| Pro R6 | pro | `8 / 7 / 8 / 9` | Fixed `sGardyloo` outer-lip walk (`pourX = D.xa`/`D.xb`, `aimY = D.P + 4`) & `g.know.deck` gate (`tidy.ts:229`); `plSkyBridge` attached-end checks (`joins`/`plNext`) & mid-pier `onHouses`; `plCarrierInTransit` across `sNoPane`/`plStep`/`build.ts:986`; `!bGoingUp` + outside ground-house gate for `bPick` Sky Home claim; `loftExpand` homeless `"home"` planning + `plHouseBusy` + `roofgarden` parity; `pGoCut` small-village cutter (`bAlive >= 3`) + `pWoodShort` reserve; `sLeapOff` unconditional `-s.d` on hanging `s.jl`; unconditional `plRouteSound` in `plHouseOn`; `plUpperClear` column-specific `sTop`; `plDeckFootAt` excluding cistern/garden roofs; `sPlan:179` overhead deck check; `loftService` `plRouteSound`; explicit `harness/soak.js` `--gw` & vertical invariants. |
| Pro R7 | pro | *Errored (`429`)* | Quota reached (`RESOURCE_EXHAUSTED`, reset ~3h20m) during Pro R7 evaluation right after all Pro R6 fixes were applied to `docs/ambitious-platforms-plan.md`. User requested winding down and saving progress to the local branch. |

---

## Current State & Exact Next Steps to Resume
- **Code changes**: **None yet** — no product `.ts`/`.js` files have been modified; the worktree is clean except for this status handoff and the vetted plan under `docs/`.
- **Plan state**: `docs/ambitious-platforms-plan.md` incorporates **all fixes through Pro R6** and has not yet received its post-R6 score because Pro R7 hit HTTP `429 RESOURCE_EXHAUSTED`.

### To Resume (`/vibe-feature` workflow)
1. **Finish plan gate**: Run a fresh, independent, read-only evaluation of `docs/ambitious-platforms-plan.md` against the four agreed criteria above until a single complete evaluation scores **>= 9/10 on all four criteria**.
2. **Post accepted plan & milestone diagram** in chat before coding.
3. **Implement** the plan in `/Users/egecan/Code/pleasand-ambitious-platforms` (`platforms.ts`, `lofts.ts`, `storeys.ts`, `build.ts`, `cursor.ts`, `paths.ts`, `peasants.ts`, `hand.ts`, `tidy.ts`, `harness/soak.js`, `test/platforms.js`, `test/lofts.js`).
4. **Verify**:
   - `./scripts/verify.sh` (checked + release WASM, `typecheck`, full `npm test`, `selftest`, `npm run build`, `smoke-dist.js`)
   - Multi-seed 60k-tick `--fail-on-stuck` soaks (`272`w, `1088`w, `--preset rich`) verifying autonomous vertical skylines (`maxLvl >= 4`, `minP <= 55`, Sky Gardens, Upper Wings, Twin Towers, Sky Bridges)
   - Capture live browser screenshots at both widths.
5. **Independent code review**: Pass **two consecutive clean P0/P1 reviews** on the exact same candidate commit (remove `docs/ambitious-platforms-status.md` before final PR commit if only the product diff / `docs/ambitious-platforms-plan.md` is desired).
6. **Push & open PR** against `origin/master` (`1c9c650`).
