# Plan: Ambitious Vertical Platforms ("Skyward Village")

## 1. Problem Statement & Baseline Evidence

In the current codebase (`1c9c650`), platforms (`platforms.ts`) and upstairs lofts (`lofts.ts`) exist, yet autonomous villages almost never make meaningful use of the ~130 rows of open vertical sky (`GH = 186`, valley floor typically rows 135–165):

Measured 50,000-tick hands-off baseline (`harness`, 272-wide):
- **Seed 1**: `know.storey = true`, `know.deck = false` → **0 decks, 0 lofts**
- **Seed 3**: `know.storey = false`, `know.deck = false` → **0 decks, 0 lofts** (stays plain past tick 20k, as asserted by `test/platforms.js:175` & `test/storeys.js:125`)
- **Seed 7**: `know.storey = true`, `know.deck = true` → **2 flat floor-1 decks (`minP = 117`), 0 lofts**
- **Seed 11**: `know.storey = true`, `know.deck = true` → **2 decks, 1 loft (`minP = 109`), max floor 2**

Root causes identified in code:
1. **Last-resort discovery (`platforms.ts:349–363`, `build.ts:1574`)**: `plReady(g)` requires `noStoreyT` (all roofs exhausted) AND `sCrowded`; `plSomewhere(g)` only inspects homeless peasants (`!bHome(g, p)`), returning `false` whenever everyone is housed; and `"deck"` is only sparked on waking rough (`bWake`).
2. **Desperation-only founding (`platforms.ts:370`)**: `plTry` only runs for a homeless peasant (`!bHome(g, p)`) after `sTry` fails. A housed village never builds a platform on its own.
3. **Siloed upper floors (`platforms.ts:47, 300, 397`)**: `plFindJoin` skips `D.below`, `PL_UNDER` bans building over another deck (`deck: 1`), and `plFoot` / `plCommit` only land trestle legs on ground or house roofs (`plRoofAt`), never on lower decks. Upper floors cannot branch sideways into upper-tier streets or bridge across to neighbouring towers.
4. **Sluggish, capped upward stacking (`lofts.ts:124, 352–373`)**: `loftExpand` enforces a 6,000-tick cooldown (`loftAfter`), blocks whenever any house is going up or anyone is homeless, and stops after 1 of each store (`pantry`, `stone`, `timber`, `cistern`) within 110 columns—almost never reaching the summit wind wheel at row 1.
5. **Flat-first housing bias (`platforms.ts:311`)**: `plFind` always prefers flat floor-1 `plFindJoin` ahead of upward `loftHome`.

---

## 2. User Experience

### Hands-off villages
- Once a village invents **STOREYS** and finishes its first upper storey (or feels crowding with ≥ 3 finished non-hut houses), villagers look up at the empty sky and invent **PLATFORMS** without having to exhaust every roof and sleep rough first.
- Even when everyone currently has a bed, thriving villages proactively found an initial platform tower above the roofs and climb floor by floor—building stores (`pantry`, `stone`, `timber`, `cistern`), sunlit **Sky Gardens** (`garden`) that ripen real sheaves high in the sky, and **Sky Homes** (`home`) for homeless neighbours and newcomers.
- Towers ambitiously push all the way up to the **summit wind wheel** (row 1, `TOP OF THE WORLD`), turning the village skyline into a multi-story silhouette spanning most of the usable sky.
- Once Tower 1 reaches floor 2+, villagers alternate vertical climbs with horizontal/multi-tower ambition: founding Tower 2 on Tower 1's ladder (`base.d`) side with opposite ladder parity (`r.d === -base.d`) within clear-span **Sky Bridge** reach (`6–17` columns clear of Tower 1's vertical loft shaft) and level elevation (`Pmax = base.P`), broadening both towers' floor-1 bases **outward** into open space to support outward **Upper-Tier High Streets ("Sky Wings")** on floor 3+/5+, and spanning high-altitude **Sky Bridges** (`level >= 2`) across the center chasm between towers so peasants commute directly at altitude.
- Villagers actively inhabit and use every level: climbing switchbacks to build and stock stores, eating from pantries and Sky Gardens, harvesting surplus garden sheaves into pantries, drawing cistern water for fires, crossing sky bridges, and strolling to high decks and summits for the view—using ladders, bridges, and ropes cleanly without taking accidental high-altitude fall stuns or deaths.

### CURSOR controls
- All existing CURSOR actions (`PLATFORM`, `+ HOME`, `+ PANTRY`, `+ CISTERN`, `+ STONE`, `+ TIMBER`, `UP`, `DOWN`, `SUPPER`, `SHOWER`, `HOUSE`, `FINISH`, `RESTOCK`, `PRIORITY`, `BURN`, `DESTROY`) work identically.
- **`+ GARDEN`** (`"up-garden"`) joins `LOFT_MENU` on any deck/house card.
- **`+ WING`** (`"sky-wing"`) is shown on finished non-bridge upper decks (`(D.level || 1) >= 2`) and dimmed via `loftWhy` when unavailable (`"mend the stairs first"`, `"already extended"`, `"no room beside this floor"`, `"nobody left to build it"`). Both `loftWhy` and `loftOrder` share `plFindWing(g, D)`.
- **`+ BRIDGE`** (`"sky-bridge"`) is shown on finished non-bridge decks (`(D.level || 1) >= 2` or when `>= 2` towers exist) and dimmed via `loftWhy` when unavailable (`"mend the stairs first"`, `"no neighbouring tower in reach"`, `"nobody left to build it"`). Both `loftWhy` and `loftOrder` share `plFindBridge(g, D)`.
- Sky Bridges themselves have clean cards showing `BRIDGE: floor N · links two towers`, standard `FINISH`/`RESTOCK`/`PRIORITY`/`BURN`/`DESTROY`, and NO invalid `LOFT_MENU`/`WINCH`/`house plot` entries.
- `DESTROY` refusals explain clearly: `"take down the other platforms first"` whenever any dependent deck (`below`, `joins`, `bridgeFrom`, `bridgeTo`, `onDecks`) relies on it, else `"houses stand on it. those first"`.

### Dialogue & Achievements (Pleasand voice)
- **Achievements**:
  - `skybridge`: `["SKY BRIDGE", "two towers joined in the clouds. no need to climb down anymore"]`
  - `skygarden`: `["SKY GARDEN", "wheat in the clouds. the ducks had to take the ladder"]`
- **Chatter** (`P_SAY`):
  - `skyBridge`: `["a bridge in the sky!", "saves three flights of stairs", "don't look through the boards"]`
  - `skyWing`: `["another street, higher up!", "we'll build right over the roofs", "a terrace in the clouds"]`
  - `skyGarden`: `["green shoots in the sky!", "closer to the sun up here", "the rain gets here first"]`

---

## 3. Creative & Technical Architecture

### 3.1 Earlier, Natural Discovery of PLATFORMS (`platforms.ts`, `storeys.ts`)
- **Pre-storey determinism invariant**: `plReady(g)` strictly requires `!!g.know.storey` (preserving `test/platforms.js:175`, `test/storeys.js:125`, `test/hand.js:76`, and all recorded pre-storey villages bit-for-bit).
- Update `IDEAS` `"deck"` `hint` (`platforms.ts:346`) to `"storeys, and an eye on the empty sky"`.
- **Fix `plSomewhere(g)` for housed villages (`platforms.ts:354–363`)**:
  - First scan up to 3 living homeless peasants (`!p.dead && !bHome(g, p)`).
  - If no homeless peasants were found (e.g., everyone is housed right after a storey finishes), fall back to scanning up to 3 living walking peasants (`!p.dead && p.state === "walk"`).
  - Cache `g.plSpotT` / `g.plSpotOk` for 3,000 ticks (re-checking after 600 ticks if `!g.plSpotOk` and a finished storey exists).
- **Updated `plReady(g)` (non-hut house count preserves `test/storeys.js:226` across BOTH `sStep` AND `bWake`/`iEureka`!)**:
  ```ts
  function plReady(g: Game) {
    if (!g.know.storey || !plSomewhere(g)) return false;
    var realHouses = 0, hasStorey = false;
    for (var k = 0; k < g.sites.length; k++) {
      var s = g.sites[k];
      if (s.kind === "storey" && s.done) hasStorey = true;
      if (s.kind === "house" && !s.hut && s.done) realHouses++;
    }
    if (hasStorey) return true;
    if (g.noStoreyT != null && g.tick - g.noStoreyT < S_CROWD_T && sCrowded(g) && realHouses >= 1) return true;
    return sCrowded(g) && realHouses >= 3;
  }
  ```
- **Natural sparks (zero RNG impact when `!g.know.storey`, preserves `test/storeys.js:226` & `250`)**:
  - Keep `bWake` rough-sleeper spark (`build.ts:1574`).
  - In `storeys.ts` `sFinish`: when a storey finishes and `p && !g.know.deck && !p.wspark && plReady(g)` and `!(g.know.farm && sRoofReady(g) && !g.know.roofgarden)`, call `wSpark(g, p, "deck")`.
  - In `storeys.ts` `sStep` (already returns immediately if `!g.know.storey`): every 600 ticks when `!g.know.deck && plReady(g)` and `!(g.know.farm && sRoofReady(g) && !g.know.roofgarden)` **and** the village has at least 1 finished storey or finished non-hut house (`g.sites.some(s => (s.kind === "storey" || (s.kind === "house" && !s.hut)) && s.done)`), pick the first living walking villager with `q.hunger < I_FED && !q.wspark` and call `wSpark(g, q, "deck")`.

### 3.2 Structural Dependency DAG & Route Soundness (`platforms.ts`, `lofts.ts`, `build.ts`, `cursor.ts`)
- **Plain JSON fields persisted in `plCommit` (`platforms.ts:420`, auto-saved by `save.ts`)**:
  - `level?: number` — `1` for floor-1 decks; `parent.level + 1` for vertical `loftPlan`; `parent.level` for sideways upper wings; `Math.max(A.level || 1, B.level || 1)` for sky bridges.
  - `jl?: { cx: number; top: number; bot: number; hang: boolean } | null` — persisted join-ladder geometry so `plDeckFootAt` and `plSkyBridge` avoid join-ladder collisions.
  - `onDecks?: number[]` — unique IDs of lower decks supporting this deck's trestle legs.
  - `onHouses?: number[]` — unique IDs of finished houses/storeys whose roofs support this deck's trestle legs (`plRoofAt`), protecting them from `raze`, `handCan`, and ruin-abandonment while the deck rests on them!
  - `bridgeFrom?: number; bridgeTo?: number;` — dedicated anchor deck IDs for Sky Bridges (`joins` remains `[]` on Sky Bridges, so `plNext` and `plStreet` are NEVER corrupted or blocked by a bridge).
  - `skyBridge?: boolean` — marks a sky bridge span (explicitly excluded in `loftHome`, `plHouseOn`, `plFinish`, `plStep:488`, `plAnyHome`, `plFindJoin`, `loftActs`, `loftCard`, `loftWhy`, `loftPlan`, `plJoin`, `plUpperJoin`).
  - `bins.grow?: number; bins.wet?: number;` — Sky Garden growth counter and moisture-boost timer.
- **Plain JSON fields on `Game`**:
  - `plAmbitionT?: number` — village-wide cooldown between autonomous `plAmbition` projects.
  - `plTimberT?: number; plTimberOk?: boolean;` — save-safe cache for `plHasTimber(g)` (stored on `g` just like `plSpotT`/`plSpotOk`, never in a module global, preserving exact save/load hash determinism!).

- **Tower Root Identity (`plRootBase(g, s)`)**:
  ```ts
  function plRootBase(g: Game, s: Site) {
    if (!s || s.kind !== "deck" || s.skyBridge) return null;
    for (var cur = s, n = 0; cur && n < 64; n++) {
      if (cur.below) {
        var lo = loftBelow(g, cur);
        if (!lo) return null;
        cur = lo; continue;
      }
      if (cur.joins && cur.joins.length) {
        var j = bSite(g, cur.joins[0]);
        if (!j) return null;
        cur = j; continue;
      }
      return cur;
    }
    return null;
  }
  ```
  - Deliberately does **not** require `loftSound`, so a tower's root identity stays stable even while a floor is under repair.

- **Strict Acyclic Dependency Graph (`plHasDependentDeck` & `plCarries`)**:
  ```ts
  function plHasDependentDeck(g: Game, s: Site) {
    if (s.kind === "deck" && (loftAbove(g, s) || plNext(g, s))) return true;
    var ids = (s.kind === "house" || s.kind === "storey") ? sStack(g, s).map(function (fl) { return fl.id; }) : null;
    for (var k = 0; k < g.sites.length; k++) {
      var t = g.sites[k];
      if (t.kind !== "deck" || t === s) continue;
      if (s.kind === "deck" && (t.bridgeFrom === s.id || t.bridgeTo === s.id || (t.onDecks && t.onDecks.indexOf(s.id) >= 0))) return true;
      if (ids && t.onHouses && ids.some(function (id) { return t.onHouses.indexOf(id) >= 0; })) return true;
    }
    return false;
  }
  function plCarries(g: Game, s: Site) {
    if (s.kind === "deck") return !!((s.house && bSite(g, s.house)) || plHasDependentDeck(g, s));
    if (s.kind === "house" || s.kind === "storey") return plHasDependentDeck(g, s);
    return false;
  }
  ```
  - **DAG guarantee**: Every `below`, `joins[0]`, `bridgeFrom`, `bridgeTo`, `onDecks`, and `onHouses` entry references an already-finished older site (`dep.id < s.id`), and `skyBridge` decks never accept dependents. Checking `sStack(g, s)` closes the `curRaze(g, H)` → `curRaze(g, S1, true)` cascade bypass (`cursor.ts:567`), ensuring `DESTROY` on a ground house `H` cannot demolish an upper storey `S1` bearing a deck leg underneath! Houses/storeys bearing platform legs are protected identically in `handCan` (`hand.ts:943`, adding `|| plCarries(g, s)`), `bInspect`, and `cursor.ts:290`.
  - **`cursor.ts:290` raze reason**:
    ```ts
    if (plCarries(g, s)) return plHasDependentDeck(g, s) ? "take down the other platforms first" : "houses stand on it. those first";
    ```
- **Unified Route Soundness (`plRouteSound(g, s)`) & Wing-Stacked Lofts**:
  ```ts
  function plRouteSound(g: Game, s: Site) {
    if (!s || s.kind !== "deck") return null;
    if (s.skyBridge) {
      if (!loftSound(g, s)) return null;
      var a = bSite(g, s.bridgeFrom), b = bSite(g, s.bridgeTo);
      return (a && plRouteSound(g, a)) || (b && plRouteSound(g, b)) || null;
    }
    for (var cur = s, n = 0; cur && n < 64; n++) {
      if (!loftSound(g, cur)) return null;
      if (cur.below) {
        var lo = loftBelow(g, cur);
        if (!lo) return null;   /* orphaned loft: never treat as floor-1 root */
        cur = lo; continue;
      }
      if (cur.joins && cur.joins.length) {
        var j = bSite(g, cur.joins[0]);
        if (!j) return null;    /* orphaned street/wing: never treat as floor-1 root */
        cur = j; continue;
      }
      return cur.lad >= 0 ? cur : null;   /* floor-1 root MUST have a real ground ladder! */
    }
    return null;
  }
  ```
  - `loftRun(g, s)` walks `s.below` to `shaftBase = loftBase(g, s)` checking `loftSound` at every step AND verifies `!!plRouteSound(g, shaftBase)`.
  - **Clean separation for Wing-Stacked Lofts (`loftWheel` vs `plRootWheel`)**:
    - `loftWheel(g, shaftBase)` stays strictly on `shaftBase`'s own vertical `below` shaft! Thus `loftCall(..., "supper")` always targets `stop = loftWheel(g, shaftBase) || shaftBase` on the **exact same vertical shaft** (so `loftRun(g, stop) === loftRun(g, s)` ALWAYS holds in `loftTask:567`, bunting at `loftDraw:632` draws at `stop`, and `loftOrder:204` announces `"supper at the top!"` when `loftWheel(g, shaftBase)` exists, `"supper on the wing landing!"` when `shaftBase.level > 1`, else `"supper on the first landing!"`).
    - New helper `plRootWheel(g, s)` checks whether ANY sound deck sharing `plRootBase(g, s)` is a `summit` (with `loftRun(g, t)` sound): used for the 2x `k.pull` wind-power speed bonus (`loftTask:570`), the `WINCH` card readout (`loftCard:227`), spinning the summit wind wheel when a wing-loft basket pulls (`loftDraw:636`), and `loftService` (`ROOM SERVICE` counting finished lofts across the connected `plRootBase(g, s)` tower — **requiring `plRouteSound(g, t)` on every counted loft** to preserve `test/lofts.js:355`!).
  - `plHouseOn(g, s, who?)` (`platforms.ts:441`): unconditionally guard **`if (s.skyBridge || !plRouteSound(g, s)) return null;`** (covering floor-1 `B1_ext` joins too when root `B1` is under repair!) and accept an optional preferred homeless peasant `who` (used by `bPick` so the claiming peasant receives the house directly).
  - Enforced consistently in `loftPlan`, `loftFree`, `loftTask`, `plHouseOn`, `plUpperJoin`, and `plSkyBridge`.
- **Hand-lift & Orphan Safety (`platforms.ts`, `build.ts`, `lofts.ts`, `hand.ts`, `storeys.ts`)**:
  - `plJoin`: add `|| D.handH || D.handD || D.skyBridge` to line 213's early refusal guard; `plFindJoin` explicitly skips `D.skyBridge || D.handH || D.handD`.
  - `hand.ts:943` (`handCan`): add `|| plCarries(g, s)` so the Hand cannot move a house whose roof bears a platform leg (`onHouses`).
  - `sPlan:179` (`storeys.ts`): whenever ANY deck overlaps columns `x0..x1` overhead (whether `H.deck` or a ground house!), verify `Fs - 17` (`PL_OVER_SITE = 3` rows above the new gable at `Fs - 14`) is clear of that deck so a flat never squeezes within 2 rows of a platform above it.
  - `plStep`: helper `plHeldAncestor(g, s)` walks ancestor dependencies (`below`, `joins[0]`, `bridgeFrom`, `bridgeTo`, `onDecks`, `onHouses`, `deck`, `base`) **transitively** (with a visited set and depth cap `<= 64`) and returns `true` if ANY transitive ancestor currently has `handH || handD`. Split `plStep`'s site loop cleanly into **two passes**:
    - **Pass 1 (Orphan Cascade)**: iterate backward; skip `s.handH || s.handD || plHeldAncestor(g, s)`; if any required direct parent/anchor (`below`, `joins[0]`, `bridgeFrom`, `bridgeTo`, `onDecks`, `onHouses`) or `house.deck` is missing (`!bSite(g, id)`), cleanly refund stock, remove `s`, and reset `k = g.sites.length` so multi-tier cascades clean up atomically in one tick.
    - **Pass 2 (Per-Deck Maintenance — strictly BACKWARD `k = g.sites.length - 1; k >= 0; k--`!)**: preserves `test/lofts.js:97` (`!home.house && cottage.house`), calling `plTrim` (`g.tick % 300 === 0`), `plHouseOn` (`g.tick % 600 === 0`), and deck/sky-house unstone fallback (`g.tick % 300 === 0`) **exactly once per surviving site**.
  - `build.ts:217`: extend `if ((s.below || (s.level || 1) > 1 || (s.joins && s.joins.length) || s.skyBridge || s.commissioned) && s.curBy !== "raze") loftCrumble(g, s);` so abandoned/orphaned joined decks, upper wings, and sky bridges all crumble cleanly with zero orphan planks/rungs.
  - **`loftCrumble` (`lofts.ts:286`)**: explicitly shatter `e.v === MAT.GLASS` into `MAT.EMPTY` (since `curCrumble(MAT.GLASS)` returns static `MAT.GLASS`) so an abandoned Sky Garden never leaves floating glass panes!

### 3.3 Upper-Tier Clearances & Deck-Supported Legs (`platforms.ts`)
- Ground-tier `plPlan` keeps `PL_UNDER` (`deck: 1`) and `PL_LEG = 36` unchanged (preserving `test/platforms.js:196`).
- **`PL_UPPER_LEG = 44`**: maximum trestle leg length for deck-supported upper wings and mid-span bridge piers (`deckOk = true`), ensuring Floor-3 Sky Wings (`B1_ext.P - L3.P = 32..43` rows over a stepped-down base extension, a `"home"` on `L2`, or a storey on `B1`) reliably reach lower-deck shoulders!
- **`PL_FORBID_OVER = { foundry: 1, furnace: 1, moonrocket: 1, observatory: 1, lighthouse: 1, heap: 1 }`** — forbidden beneath ANY deck (ground or upper).
- **`plUpperClear(g, x, Ptarget, head, ownRoot)`** (for upper wings `head = PL_ROOM (16)` and sky bridges `head = 11`):
  1. Reject if any site covering column `x` has `PL_FORBID_OVER[s.kind]`.
  2. **Protect distinct tower vertical shafts**: reject if any deck `s` that is a distinct tower trunk (`s.kind === "deck" && !s.joins?.length && !s.skyBridge && (!ownRoot || plRootBase(g, s) !== ownRoot)`) has `x >= s.hx0 - 4 && x <= s.hx0 + 14`.
  3. Reject if any site covering column `x` intersects the vertical band `[Ptarget - head, Ptarget]`: for non-deck sites or decks with a loft/house, check `s.y0 <= Ptarget && s.y1 >= Ptarget - head`; for bare decks / `skyBridge` decks (`s.kind === "deck" && !s.loft && !s.house`), compute the column-specific top `sTop = (s.jl && Math.abs(x - s.jl.cx) <= 1) ? s.jl.top : (s.rise && x === s.xn ? Math.min(s.P, s.y0) : s.P)` and check `sTop <= Ptarget && s.y1 >= Ptarget - head` (preventing a `hang = true` bridge's `s.y0` from falsely rejecting clear overhead decks across mid-span!).
  4. For any site strictly below `Ptarget` (`s.y0 > Ptarget`, or a lower `deck` with `s.P > Ptarget`):
     - If `s.kind === "deck"`:
       - `s.skyBridge`: require `s.P - Ptarget >= 12`.
       - `s.loft`: require `s.P - Ptarget >= 14` when `x >= s.hx0 && x <= s.hx0 + 10`, else `s.P - Ptarget >= 12`.
       - Else (house plot / house): check if `x` is inside the house/storey footprint (`x >= s.hx0 && x <= s.hx0 + 10`, or within any storey box on `s.house`).
         - Inside footprint: `req = 18`; if `s.house` (`h = bSite(g, s.house)`), compute `st = sStack(g, h)`, add `(st.length - 1) * S_ROWS`; if `sBelled(g, h) || sRoofOf(g, h)`, compute actual top row `topY = Math.min(st[st.length - 1].y0, roof ? roof.y0 : 1e9, bell ? bell.y0 : 1e9)` and require `topY - Ptarget >= 12` (full standing clearance above bell/roof garden, allowing high Floor 5–6 wings while blocking low wings over bells/gardens); require `s.P - Ptarget >= req`.
         - Outside footprint (deck shoulders & outside ladder columns): require only `s.P - Ptarget >= 12`.
     - Else (non-deck site): require `s.y0 - Ptarget >= (PL_ROOFED[s.kind] ? PL_OVER_SITE : PL_OVER_GROUND)`.
  5. Scan terrain cells from `Ptarget + 1` down to `g.gh`: reject fire/ember/hot/sapling; treat grown tree crowns, `plRoofed(g, x, y)`, AND **finished loft flat roofs (`s.kind === "deck" && s.loft && x >= s.hx0 && x <= s.hx0 + 10 && y <= s.P - 11`)** as roofed (`PL_OVER_SITE = 3`), matching Step 4's 14-row loft clearance rule; everything else requires `PL_OVER_GROUND = 12`.
- **`plDeckFootAt(g, x, y)`** (used when `plFoot(g, x, y0, most, roof, deckOk)` has `deckOk = true`):
  - Returns the lower deck `L` if `(x, y)` is a valid solid `MAT.PLANK` or `MAT.BRICK` support cell on `L`:
    1. `L.kind === "deck" && L.done && !L.repair && !L.handH && !L.handD && !L.handX && !L.skyBridge && !L.burning`
    2. Never in `L`'s ladder columns (`L.lad >= 0 && Math.abs(x - L.lad) <= 1`), nor in `L.jl` (`L.jl && Math.abs(x - L.jl.cx) <= 1`), nor in any storey ladder column on `L.house`.
    3. **Deck shoulder (`y === L.P`)**: `x >= L.xa && x <= L.xb`, AND strictly outside the 11-wide building/future-house footprint (`x < L.hx0 || x > L.hx0 + 10`).
    4. **Flat store roof (`y === L.P - 11`)**: `(L.loft === "stone" || L.loft === "timber" || L.loft === "pantry") && !loftAbove(g, L)` and `x >= L.hx0 + 1 && x <= L.hx0 + 9` (solid `PLANK`/`BRICK` only — explicitly excluding `cistern` rain gutters and `garden` skylights!).
  - Because `plFoot` scans top-down and rejects any `bMarked` cell that is neither a valid `plRoofAt` nor a valid `plDeckFootAt`, legs NEVER pierce through a house, store, door, or ladder.
- **Fix `plLegs` & `plCommit` leg + downward-step/hanging-deck reach (`platforms.ts:161–182, 394–419`)**:
  - `plLegs(g, xa, xb, P, d, rest, deckOk)` uses `maxLeg = deckOk ? PL_UPPER_LEG : PL_LEG`, stores exact per-column foot rows `{ x: got, a: a, b: b, gy: gy }` on each leg, AND attaches `legs.onDecks` (unique lower deck IDs returned by `plDeckFootAt`) AND `legs.onHouses` (unique house/storey IDs returned by `plRoofSiteAt(g, x, y)` whenever a leg lands on a roof!).
  - `plCommit` uses `foot = (x === L.x ? L.a : L.b)` when `L.a != null` (falling back to `plFoot(..., !!r.deckLegs)`), and sets `e.rd = Math.max(PL_LEG, foot - r.P) + 1` so builders kneeling at the upper deck edge can always lower and repair legs up to `PL_UPPER_LEG` rows.
  - **Downward step-riser & hanging-ladder deck reach (fixes `B_REACH_DOWN = 2` deadlock)**:
    - Record `parentP: D.P` directly inside `plJoinAt` (as well as `plUpperJoin` and `plSkyBridge`) so direct `test/platforms.js:466` calls stay consistent, and guard `r.parentP != null` in `plCommit`.
    - When `r.rise` steps downward (`r.parentP != null && r.P > r.parentP`), set `e.rd = Math.max(B_REACH_DOWN, r.P - r.parentP + 2)` on all `r.rise` cells AND on near deck cells (`Math.abs(x - r.xn) <= 3`) so builders standing on parent deck `D` at `fy = D.P - 1` can lay `+2`/`+3` stepped-down Sky Wings and bridges without stalling!
    - When `r.jl?.hang` hangs downward, set `e.rd = J.bot - J.top + 3` on the 3 deck cells directly under `J` (`Math.abs(x - J.cx) <= 1`) so builders can reach the landing cleanly from `D` or the bottom rung.

### 3.4 Upper-Tier High Streets ("Sky Wings", `plUpperJoin` / `plFindWing`) & Sky Bridges (`plSkyBridge` / `plFindBridge`)
#### Upper-Tier High Streets (`plUpperJoin(g, D, W)` & shared `plFindWing(g, D)`)
- Eligibility for parent deck `D`:
  - `D.kind === "deck" && D.done && !D.repair && !D.handH && !D.handD && !D.skyBridge && (D.level || 1) >= 2 && plRouteSound(g, D)`
  - Not already extended (`!plNext(g, D)`).
  - Direction `grow = plGrow(D)` (`D.grow || -D.d`), strictly away from `D`'s inside hatch so walkers exit `D`'s ladder, cross `D`, and step straight onto the wing without crossing an open hatch.
  - Shared helper `plFindWing(g, D)` tries `W = 19` then `W = 23` via `plUpperJoin(g, D, W)` (used identically by `loftWhy`, `loftOrder`, `plFindJoin(..., true)`, and `plAmbition`).
  - **Non-capping elevation rows (`PL_UPPER_ROWS = [0, 1..PL_STEP, PL_STEP+1..PL_HOP]`, strictly `P >= D.P`)**:
    - Never allows `P < D.P`, so an Upper Wing NEVER places a standing ladder on `D`'s shoulder (preserving `loftPlan`'s switchback ladder slot for the next floor up).
    - Flush (`P === D.P`), downward step riser (`1..PL_STEP` in the wing's own near column `xn`), or downward **hanging** join ladder (`PL_STEP+1..PL_HOP` in the wing's own 3 near columns `xa..xa+2` / `xb-2..xb`, built top-down from `D`).
  - **Adjacent-stack compatibility (allows branching off `L2`/`L3` even after `loftAbove(g, D)` exists)**:
    - Check `xa..xb` (and far outside column `grow > 0 ? xb + 1 : xa - 1`) are clear & unmarked for `P - PL_ROOM .. y1` (with `P - PL_ROOM >= 1`, row 0 clear) and pass `plUpperClear(g, x, P, PL_ROOM, plRootBase(g, D))`.
    - At `D`'s own adjacent edge column `xd` (`grow > 0 ? xa - 1 : xb + 1`), do NOT reject `loftAbove(g, D)`'s overhead deck/ladder; instead verify walking passage across `xd` (`y = D.P - 9 .. D.P - 1`) contains only passable cells (`AIRY[c] || c === MAT.LADDER || c === MAT.TRESTLE || c === MAT.DOOR`) and `pSolid(g, xd, D.P)`.
  - **Supports**: `plLegs(g, xa, xb, P, -grow, [], true)` (`deckOk = true`, `PL_UPPER_LEG = 44`), landing trestle legs on lower decks (`B1_ext`, `L2`/`L3` wings, etc.), store roofs, house roofs, or ground, storing `onDecks` and `level: D.level`.
  - `plCommit` emits `P_SAY.skyWing` and feed text `who + " is extending an upper street on floor " + r.level` when planning an upper wing.
  - `plNote`: displays `" (FLOOR " + s.level + ", UPPER STREET)"` for `(s.level || 1) >= 2 && !s.below && !s.skyBridge`.

#### Sky Bridges (`plSkyBridge(g, A, B)` & shared `plFindBridge(g, D)`)
- Connects two finished sound decks `A` (left) and `B` (right) (`A.xb < B.xa`, `A.id !== B.id`):
  1. Both `!skyBridge`, `done`, `!repair`, `!handH`, `!handD`, `plRouteSound(g, A) && plRouteSound(g, B)`.
  2. **Solid, unattached facing ends (passable entry/exit for inside hatches, outside ladders, join ladders, AND existing street/wing attachments!)**:
     - Require `!(A.lad >= 0 && A.d > 0)` AND `!(A.jl && A.jl.cx >= A.xb - 2)` AND `!(A.joins?.length && plGrow(A) < 0)` AND `!(plNext(g, A) && plGrow(A) > 0)` (clear, unattached right end on `A`).
     - Require `!(B.lad >= 0 && B.d < 0)` AND `!(B.jl && B.jl.cx <= B.xa + 2)` AND `!(B.joins?.length && plGrow(B) > 0)` AND `!(plNext(g, B) && plGrow(B) < 0)` (clear, unattached left end on `B`).
  3. **Distinct groups & no parallel spam**: `A` and `B` must NOT share the same root tower (`plRootBase(g, A) !== plRootBase(g, B)`), and no existing `skyBridge` may already link those two root bases within `16` rows vertically.
  4. **Gap & height**:
     - `gap = B.xa - A.xb - 1`, `4 <= gap <= 2 * PL_SPAN` (`4..34` cols; clear-span truss for `4..17`, mid-pier for `18..34`).
     - `|A.P - B.P| <= PL_HOP` (`<= 12` rows).
  5. **Non-capping bridge elevation (`P = Math.max(A.P, B.P)`)**:
     - Always sits at the **lower** deck's row so it NEVER places a standing ladder on either tower's shoulder—both towers stay 100% free to climb to `summit` (row 1).
     - Lower end (`P === end.P`): flush walk-on connection.
     - Higher end (`P > high.P`):
       - `1..PL_STEP` rows: step riser in the bridge's own adjacent end column (`xa` if `A` is higher, `xb` if `B` is higher).
       - `PL_STEP+1..PL_HOP` rows (requires `gap >= 5`): **hanging** join ladder (`jl.hang = true`) in the bridge's own 3 end columns beside the higher deck (`xa..xa+2` if `A` is higher, `xb-2..xb` if `B` is higher), built top-down from the higher deck (`test/platforms.js:461`).
  6. **Build direction, Clearance, Supports & Box**:
     - Explicit `grow = A.P <= B.P ? 1 : -1` and `d = -grow` so `plCommit:403` (`from`) lays deck cells outward cleanly from the higher/flush end (and builds any hanging `jl` first in `PL_PH_LAD`).
     - Require `P >= 12` (11 rows walking headroom, row 0 clear).
     - Every column `x = xa .. xb`: `plUpperClear(g, x, P, 11, null)` is valid (also refuses overlapping any third tower's vertical shaft), and `[Math.min(P, A.P, B.P) - 10 .. P]` at the transition end + `[P - 11 .. P]` across the span are clear & unmarked. Verify facing edge walkability (`AIRY || LADDER || TRESTLE || DOOR`) at `A.xb` (`A.P - 9 .. A.P - 1`) and `B.xa` (`B.P - 9 .. B.P - 1`).
     - `gap <= PL_SPAN` (`<= 17`): clear-span truss + 2-row `MAT.TRESTLE` corbel brackets under `xa` and `xb` placed in phase **`PL_PH_TOP` (`300`, after `PL_PH_DECK = 200` so `bSupported` holds)**: for each end `cx ∈ [xa, xb]`, loop `for (var cy = P + 1; cy <= P + 2; cy++) { if (!AIRY[pCell(g, cx, cy)] || bMarked(g, cx, cy)) break; corbels.push([cx, cy]); }` (guards **every** corbel row `P + 1` and `P + 2` against terrain or marked sites; each cell gets `e.rd = 4; e.drive = true;`).
     - `gap > PL_SPAN` (`18..34`): require a 2-wide `MAT.TRESTLE` mid-span pier near `Math.floor((xa + xb) / 2)` (±3 cols, **explicitly constrained so `lx - xa <= PL_SPAN && xb - (lx + 1) <= PL_SPAN`** — never exceeding `PL_SPAN` on either side even at `gap = 34`!) landing cleanly via `plFoot(..., PL_UPPER_LEG - 1, true, true)`, recording exact per-column `a`/`b` feet and ANY `onDecks` (`plDeckFootAt`) AND **`onHouses` (`plRoofSiteAt`)**!
     - Explicit bounding box: `box = [xa, Math.min(P, A.P, B.P), xb, low - 1]`, where `low` covers the lowest corbel/pier foot (`Math.max(P + 1, ...corbelY + 1, ...legGy)`).
  7. **Shared partner selection (`plFindBridge(g, D)`)**:
     - Scans all candidate decks `O` on both sides (`O.xb < D.xa` and `O.xa > D.xb`), evaluates `plSkyBridge(g, left, right)`, and returns the best plan scoring lowest `|A.P - B.P| * 4 + gap` (preferring level, shortest clear-span bridges). Shared identically by `loftWhy` (`"sky-bridge"`) and `loftOrder` (`"sky-bridge"`).
  8. **CURSOR plumbing, metadata & visuals**:
     - `skyBridge: true`, `joins: []`, `bridgeFrom: A.id`, `bridgeTo: B.id`, `hx0: xa`, `onDecks`, `level: Math.max(A.level || 1, B.level || 1)`.
     - **Rendered in `loftDraw` with explicit guard order**: first `if (s.handH || s.handD || !(s.done || s.repair)) continue;`, then render `if (s.skyBridge)` (background-only `g.m[j] === MAT.EMPTY` low timber handrail posts `P - 3 .. P - 1` every 4 cols, top rail `P - 3`, corbel accent struts, and mid-span red/brass pennant dots — never drawn while half-built or held in the Hand!), then `if (!s.below) continue;` for vertical stacks.
     - `plLabel`: `"the sky bridge"`; `plNote`: `" (SKY BRIDGE, FLOOR " + (s.level || 1) + ")"`; `loftCard`: short-circuits for `D.skyBridge` to show `["BRIDGE", "floor " + (D.level || 1) + " · links two towers"]` (no `WINCH` / `"house plot"`); `loftActs`: returns `[]` for `D.skyBridge`, appends `+ WING` (`"sky-wing"`) on non-bridge `(D.done || D.repair) && (D.level || 1) >= 2` decks and `+ BRIDGE` (`"sky-bridge"`) on non-bridge `(D.done || D.repair)` decks when `(D.level || 1) >= 2` or `>= 2` towers exist (dimming via `loftWhy` during repair, matching `LOFT_MENU`).
     - `loftWhy` explicitly handles `"sky-wing"` and `"sky-bridge"` (refusing `D.skyBridge`, `!bAlive(g)`, `!plRouteSound(g, D)`, `plNext(g, D)` for wing, and missing `plFindWing`/`plFindBridge` with clear messages).
     - `loftOrder` commits `plFindWing(g, D)` / `plFindBridge(g, D)`, selects the new site, and pans the camera; if `!r` on a stale click, emits a tailored message (`"no room beside this floor"` for `"sky-wing"`, `"no neighbouring tower in reach"` for `"sky-bridge"`).
     - `plCommit` emits `P_SAY.skyBridge` and feed text `who + " is spanning a sky bridge on floor " + r.level`; `plFinish` announces `"<who> linked the towers with a sky bridge"`, grants `achieve(g, "skybridge")`, and skips `plHouseOn` (as do `plStep:488`, `plAnyHome`, and `loftHome`).

### 3.5 New Loft Room: Sky Garden (`garden`) (`lofts.ts`, `platforms.ts`, `storeys.ts`, `build.ts`)
- Add `"garden"` to `Loft`, `LOFT_NAMES.garden = "sky garden"`, `LOFT_CAP.garden = 8`, `LOFT_PAINT.garden = hex32("#66c95b")`, and `LOFT_MENU`:
  `{ what: "up-garden", label: "+ GARDEN", full: "SKY GARDEN  a sunlit planter bed that grows sheaves in the sky" }`
- **Structure & Material-Shortage Safety (`loftFrame`, `storeys.ts:sNoPane`, `build.ts:bUnstone`)**:
  - 11-wide through-room (`bDoors` at `hx0`, `hx0 + 10`, side walls at `P - 10`, flat roof at `P - 11`, `rise = 14`, `head = 11`).
  - Explicit pure-geometry reach helpers **`sGlassForSite(g, s)`** and **`plStoneForSite(g, s)`**: use pure geometric vertical-weighted distance `Math.abs(s.cx - p.x) + Math.abs(s.cy - p.y) * vertical < B_SITE_RANGE` (WITHOUT `prio`/`bHouseWaits`/`owner` bonuses so toggling PRIORITY never skews material availability!), exclude Hill-bound rubble carriers (`!p.rubble`) from `plStoneForSite`, and add finished sound `stone` lofts within `LOFT_NEAR` of `s.cx` for stone; plus **`sGlassCount(g, cx, cy)`** using the same `|p.x - cx| + |p.y - cy| * 0.35 < B_SITE_RANGE` for planning.
  - Skylight roof: place 3 `MAT.GLASS` panes in the middle (`hx0 + 4 .. hx0 + 6`) ONLY if `sGlassCount(g, r.hx0 + 5, r.P - 6) >= 3` (matching real `bNearestSite` reach so wide `1088`w valleys never stall on unreachable glass!); rest in `W` (`BRICK` or `PLANK`).
  - **Prevent glass/stone deadlocks (including wide `1088`w valleys, repair decks, and active-carrier transit!)**:
    - Shared active-carrier helper **`plCarrierInTransit(g, s, r)`**: returns `true` if any living peasant is fetching (`q.task?.work === s.id && q.task?.good === r`) OR actively bringing material (`q.task?.kind === "build" && q.task?.site === s.id && bBrings(g, q, s)`). Used consistently across `sNoPane`, `plStep`, AND `build.ts:986` so no carrier in transit (including `stone`-loft fetches up to 170 cols or `prio` builders) is ever cut off mid-commute! Also reset `s.noStone = 0` / `s.noGlass = 0` in `bTaskBuild` whenever a stone/glass cell is laid.
    - Extend `sNoPane(g)` (`storeys.ts:349`): do **NOT** early-return on global `sPane(g)` before checking `deck` sites! For `s.kind === "storey"`, preserve the existing global `!sPane(g)` check (plus `!(s.stock?.glass >= 1)`); for `s.kind === "deck"`, check **reach-matched** `sGlassForSite(g, s) < 1 && !(s.stock?.glass >= 1) && !plCarrierInTransit(g, s, "glass")` and convert unfinished `MAT.GLASS` cells to `MAT.PLANK` with `e.a = 0`! Also invoke `sNoPane(g)` from `plStep` when `g.know.deck && !g.know.storey`.
    - Scope stone choice to reachable local stone in BOTH **`plCommit:385`** (`plStoneForPos(g, r.hx0 + 5, r.P, r.below || (r.level || 1) > 1 || r.skyBridge) >= 30`) AND **`bHousePlan:671`** (when `opts?.deck` is set, use `plStoneForPos(g, x0 + 5, F, true) >= 30` instead of global `bStoneToHand(g) >= 30` so sky houses never deadlock `bGoingUp(g)` on `1088`w maps!).
    - In `plStep` (every 300 ticks), check unfinished `s.kind === "deck"` **AND** unfinished sky houses `(s.kind === "house" && s.deck)` needing stone where `plStoneForSite(g, s) < B_AMT[MAT.BRICK] && !(s.stock?.stone >= B_AMT[MAT.BRICK]) && !plCarrierInTransit(g, s, "stone")` (using `B_AMT[MAT.BRICK] = 0.5`, NOT `1`, so a `0.5`-stone pile is never prematurely stripped!) and call `bUnstone(g, s)`.
    - In `build.ts:986`, for BOTH `s.kind === "deck"` AND `(s.kind === "house" && s.deck)`:
      - **Stone fallback (`bUnstone`)**: call `bUnstone(g, s)` (which also clears `s.stone = false`!) ONLY when `!plCarrierInTransit(g, s, "stone")` AND (`(plStoneForSite(g, s) < B_AMT[MAT.BRICK] && !(s.stock?.stone >= B_AMT[MAT.BRICK]))` OR `++s.noStone > B_NOSTONE * 2`).
      - **Glass fallback (`bUnglass(g, s)`)**: explicit helper converting unfinished `MAT.GLASS` cells on `s.kind === "deck"` to `MAT.PLANK` with `e.a = 0` when `!plCarrierInTransit(g, s, "glass")` AND (`(sGlassForSite(g, s) < 1 && !(s.stock?.glass >= 1))` OR `++s.noGlass > B_NOSTONE`).
  - `plCommit` emits `P_SAY.skyGarden` when `p` plans a Sky Garden.
- **Growth & Non-Destructive Watering (`loftRain`)**:
  - Every tick on finished sound `garden` decks (`s.loft === "garden" && s.done && !s.repair && !s.handH && !s.handD && !s.handX && !s.burning`):
    - Roof rain check: `x = s.hx0 .. s.hx0 + 10`, `y = s.P - 12`, `g.m[j] === MAT.WATER && iCoolEnough(g, j, true)`.
    - Side-drip check (catches overhead cistern showers): `x ∈ [s.xa - 1, s.xb + 1]`, `y = s.P - 11 .. s.P - 1`, `g.m[j] === MAT.WATER && iCoolEnough(g, j, true)`.
    - On match, set `s.bins.wet = Math.max(s.bins.wet || 0, 900)` without consuming drops (water budget `showerAllowance` stays 100% conserved!).
  - Every 60 ticks: decay `s.bins.wet = Math.max(0, (s.bins.wet || 0) - 60)`. If `s.bins.grain < LOFT_CAP.garden && !isWinter(g)`:
    - `rate = (s.P < 75 ? 2 : 1) * (s.bins.wet > 0 ? 2 : 1)` (higher altitude = brighter sun; water = 2x speed).
    - `s.bins.grow = (s.bins.grow || 0) + rate`.
    - When `s.bins.grow >= 80`: `s.bins.grow -= 80; s.bins.grain++; loftSupplied(g, s); achieve(g, "skygarden");`
  - **Fix `loftSupplied(g, s, p)` (`lofts.ts:233`)**: when `!p && s.loft === "garden"`, feed `"the first wheat ripened in " + bLabel(s) + " on floor " + s.level`.
- **Village Utility & Explicit Garden→Pantry Transfer (`lofts.ts`)**:
  - **Eating (`loftMeal`)**: hungry peasants eat from EITHER a `pantry` OR a `garden` with `s.bins.grain > 0`.
  - **Concurrency guard (`loftFree:388`)**: check `!g.peasants.some(q => !q.dead && (q.task?.loft === s.id || q.task?.fromGarden === s.id))` so a Sky Garden being harvested isn't simultaneously claimed by another caller.
  - **Harvesting into Pantries (`loftPick` + `loftTask` + `loftGather` + `loftServe`)**:
    - `loftPick`: when a free `pantry` has space (`pantry.bins.grain < LOFT_CAP.grain`), check `p.sheaves` first, then **check for a free sound Sky Garden (`loftFree(g, G)` within `LOFT_NEAR` with `G.bins.grain >= 4`) BEFORE falling back to `loftField`**. Start `loftCall(g, p, pantry, "reap", { fromGarden: G.id, longTrip: true })`.
    - **`loftTask:553, 557`**: bump trip timeout to `6400` when `k.longTrip || k.fromGarden || Math.abs(s.P - stop.P) > 40` (persistent `k.longTrip` prevents timeout snapping back to `4800` after `k.fromGarden` clears!), and dispatch `if (k.ear || k.bank || k.fromGarden) return loftGather(g, p, s, k);`.
    - **`loftMood:381`**: `if (k.job === "reap") return k.ear || k.fromGarden ? "is reaping for the pantry" : "is sending up sheaves";`
    - **`loftDraw:649`**: skip basket drawing while `k.ear || k.bank || k.fromGarden`.
    - **`loftGather`**: when `k.fromGarden` is set, validate `G = bSite(g, k.fromGarden)` with `G?.loft === "garden" && loftSound(g, G) && plRouteSound(g, G)` (abort via `loftEnd(g, p, false)` if lost/damaged). Call `pLeg(k, "loft-garden" + G.id)` before walking to `(G.hx0 + 5, G.P - 1)` (matching `lofts.ts:477` so `pStuck` resets cleanly between legs!), run 24 ticks of reaping pose, compute `n = Math.min(3, G.bins.grain, LOFT_CAP.grain - s.bins.grain - (p.sheaves || 0))`:
      - If `n > 0`: move `n` from `G.bins.grain` to `p.sheaves`, clear `k.fromGarden = null`, refresh `k.stop = loftCounter(g, p, s).id`, return `true`.
      - If `n <= 0`: if `(p.sheaves || 0) > 0 && s.bins.grain < LOFT_CAP.grain`, clear `k.fromGarden = null`, refresh `k.stop = loftCounter(g, p, s).id`, return `true`; else `return loftEnd(g, p, false)`.
    - Interruption safety: if interrupted before arrival, nothing moved; if interrupted after reaping, `p.sheaves` stays with the peasant (zero loss or duplication).
    - Release `t.fromGarden === s.id` in `build.ts:206` on site removal.
  - **Visuals (`loftShelves:614`)**: insert explicit `else if (s.loft === "garden")` BEFORE the timber `else` branch! Draw cedar planter box (rows 1–2), sky-blue conservatory arches in back, green growing stalks scaled to `bins.grow / 80`, golden ripe ears + tiny flower dots for `bins.grain`, and blue dew glints when `bins.wet > 0`.
  - **Card**: `loftCount(s)` → `b.grain + "/" + LOFT_CAP.garden + " sheaves" + (b.wet > 0 ? " · watered" : "")`. `loftLost` already salvages `b.grain` cleanly.

### 3.6 Ambitious Autonomous Vertical Growth & Turn-Taking (`platforms.ts`, `lofts.ts`, `storeys.ts`, `build.ts`)
1. **Spare board-equivalent wood helper (`plSpareBoards(g, cx, R)`) & valley-wide timber flow**:
   - Sums **loose spare** villager wood using `tradeLoose(p, "boards") + Math.max(0, tradeLoose(p, "logs") - (isWinter(g) ? 3 : 1)) * B_BOARDS` across living walkers within `R` (matching `loftSpare` at `lofts.ts:317–318` so autonomous platform projects NEVER raid Hill cargo `p.hlWood`/`p.hlChop` OR winter survival firewood!) PLUS `s.bins.wood` across finished sound `timber` lofts within `R`.
   - To prevent idle-village wood deadlock when local trees within `LOFT_NEAR` have been cleared (since `pWoodShort(g)` is `0` when no site is open, yet `pGoCut` at `peasants.ts:2406` scans the full valley `g.gw` as soon as a blueprint opens!), check `plSpareBoards(g, cx, LOFT_NEAR) >= 12 || (!isWinter(g) && plHasTimber(g))` where `plHasTimber(g)` scans `g.gw` for live mature trees and caches `g.plTimberT` / `g.plTimberOk` directly on `g` for 600 ticks (save-safe!).
   - **Small-village & `pGoCut` alignment (`peasants.ts:2387–2408`)**: when `g.know.deck`, allow `pGoCut` at least 1 cutter whenever `bAlive(g) >= 3` (`Math.max(1, Math.floor(bAlive(g) / P_CUTTER_OF))`) AND have `pWoodShort(g)` deduct winter survival logs & Hill cargo (`tradeLoose`) when `g.know.deck`, AND only allow an empty-handed planner fallback in `plAmbition`/`loftExpand` when EITHER a nearby finished sound `timber` loft has `>= 8` boards OR (`!isWinter(g) && bAlive(g) >= 3 && plHasTimber(g)`).
   - In both `loftExpand` and `plAmbition`, **always prefer an eligible builder carrying spare wood (`loftSpare(g, p, "wood") >= 4` or `!isWinter(g) && bWood(p) >= 2`) first**, then `bWood(p) >= 1`, and only fall back to an empty-handed planner when timber loft or cutter supply is verified (skipping immediate `bJoin` in `plCommit` if `!bUseful(g, p, s)`).
2. **Balanced Turn-Taking Between `plAmbition` and `loftExpand`**:
   - In **`loftFinish(g, s)`** (on completion, NOT only in `loftInit`): `var base = loftBase(g, s); if (base) base.loftAfter = g.tick + 1500;` so every finished floor actually waits 1,500 ticks before the next vertical floor on that same stack.
   - Restrict autonomous `loftExpand` to **true vertical tower trunks** (`!base.joins?.length && !base.skyBridge`) so it NEVER hijacks floor-1 base extensions (`B1_ext`) or Upper Wings—keeping airspace over `B1_ext` clear for Upper Wings and preserving `test/lofts.js:146`.
   - **Call order in `plStep`**: call `plAmbition(g)` **before** `loftExpand(g)`.
     - Trace `test/lofts.js:146` (`g.tick = 4200`, `base` at level 1 + `d` joined to `base`, `p.stone = 18`): `decks.length === 2` (not 0), no tower has `level >= 2` yet, floor-1 street is already length 2, and no second distinct tower exists → `plAmbition` cleanly returns `false`, and `loftExpand` immediately plans `"stone"` on `base`.
3. **Summit-Seeking `loftExpand(g)` (`lofts.ts`)**:
   - Runs every `300` ticks (hits `4200` cleanly!). Initial wait on a new base: `base.last + 1200`.
   - Wide-valley concurrency helpers **`plDeckBusy(g, cx)`** and **`plHouseBusy(g, cx)`**: on one-screen valleys (`g.gw <= 400`), identical to `plGoingUp(g)` / `bGoingUp(g)` (preserving `test/platforms.js:253` and `test/lofts.js`); on wide valleys (`g.gw > 400`), `plDeckBusy` allows up to **2** concurrent unfinished decks separated by `> 80` cols, and `plHouseBusy` only blocks when an unfinished house is within `LOFT_NEAR` of `cx` so a house on screen 1 never freezes towers on screen 4! (Keep `plGoingUp(g)` unchanged for `plTry`.)
   - Gates: `g.blaze.length || sGoingUp(g) || g.sites.some(s => (s.kind === "roofgarden" || (s.kind === "farm" && s.roof)) && !s.done) || bOpenCount(g) >= B_OPEN || !hlFed(g)` (and per-top `plDeckBusy(g, top.cx) || plHouseBusy(g, top.cx)`). When `sHomeless(g) > 0`: if `!plAnyHome(g)` (no vacant sky home plot is already waiting) and `plSpareBoards(...)` / timber is available, allow `loftExpand` to plan a `"home"` loft right away (so homeless newcomers accelerate vertical housing instead of freezing all tower climbing!); skip non-home store expansion while `sHomeless(g) > 0` so housing still comes first!
   - Only considers true tower tops (`!base.joins?.length && !base.skyBridge`, `!top.handH && !top.handD`).
   - Room choice per sound top deck `top`:
     1. **Missing local surplus store** (preserves `test/lofts.js:146`): `pantry` (if `loftField`), `stone` (spare stone ≥ 3 or iron ≥ 1), `timber` (spare wood ≥ 6), `cistern` (bucket + rain/pond).
     2. **Sky Garden**: if `g.know.farm` and this stack has no `garden` yet (`(top.level || 1) >= 2`, or no ground farm nearby), build `"garden"`.
     3. **Summit Climb ("Catch the Wind")**: if `!top.summit` and (`plSpareBoards(g, top.cx, LOFT_NEAR) >= 12 || (!isWinter(g) && plHasTimber(g))`):
        - If next flight reaches `summit` (`loftPlan(g, top, "cistern")?.summit`): prefer `"cistern"` if `g.know.bucket` (unobstructed rain catch + whole-tower shower!), else `"garden"` if `g.know.farm` and stack has no garden/already has cistern, else `"pantry"`/`"timber"`!
        - Else rotate varied rooms (gating `"cistern"` on `g.know.bucket` and `"garden"` on `g.know.farm`): `"home"` if dwellings + vacant home plots `< S_CROWD_MAX` and NO vacant un-housed home plot exists and stack has `< 2` upper home decks; else `"garden"` if `g.know.farm` and `< 2` nearby gardens; else whichever eligible room of `["pantry", "timber", "stone", ...(g.know.bucket ? ["cistern"] : [])]` appears least on this stack!
4. **Multi-Tower, Base-Broadening, Upper-Wing & Sky-Bridge Choreography (`plAmbition(g)` in `platforms.ts`)**:
   - Runs every `300` ticks when `g.know.deck && !g.blaze.length && !sGoingUp(g) && !g.sites.some(s => (s.kind === "roofgarden" || (s.kind === "farm" && s.roof)) && !s.done) && bOpenCount(g) < B_OPEN && hlFed(g) && !(g.plAmbitionT > g.tick)` (checking `plDeckBusy(g, targetX) || plHouseBusy(g, targetX)` per candidate target!).
   - Collects up to 4 eligible idle/strolling builders (`hlPlanner(p)`, `!p.climb`, `!p.rope`, `!p.fire`, `!p.panic`, preferring spare-wood carriers first) where `plSpareBoards(g, p.x, LOFT_NEAR) >= 12 || (!isWinter(g) && plHasTimber(g))`.
   - Skips all `handH || handD` decks.
   - **Ordered decision cascade** (sets `g.plAmbitionT = g.tick + 2400` on commit):
     1. **High-Altitude Sky Bridge (`Math.max(A.level || 1, B.level || 1) >= 2`, strongly preferring sky-to-sky `Math.min(A.level || 1, B.level || 1) >= 2`!)**: scan pairs of finished sound decks `(A, B)` across distinct root bases (preferring `Math.min(A.level, B.level) >= 2`, highest `(A.level || 1) + (B.level || 1)`, and clear-span `gap <= PL_SPAN`). Commit `plSkyBridge(g, A, B)` if found! (Note: opposite-parity twin towers deliberately create an alternating rhythm—inward Sky Bridges on even floors `L2/L4/L6`, outward Sky Wings on odd floors `L3/L5`.)
     2. **Found First Tower (`W = 19`/`23` preferred)**: if no decks exist yet (`decks.length === 0`), try a narrow `W ∈ [19, 23]` street-ready tower base via `plPlan` near candidate builders (keeping Tower 1 compact so Tower 2 easily fits within `<= 17` clear-span bridge reach), falling back to `plFind(g, Math.floor(builder.x))`, and commit the first valid plan.
     3. **Found Twin Tower (#2) (Opposite-Parity, Ladder-Side & Elevation Aligned!)**:
        - Count distinct floor-1 tower bases (`(s.level || 1) === 1 && !s.joins?.length && !s.skyBridge`).
        - Trigger **Tower #2** (`bases.length < 2`) as soon as Tower #1 reaches `level >= 2`, BEFORE filling Tower #1's flanks!
        - Call **`plPlan` directly** with `W = 19` preferred (`[19, 23]`) and enforce `!hlOn(g, r.xa) && !hlOn(g, r.xb)`.
        - Target placements whose loft shaft (`r.hx0 - 4 .. r.hx0 + 14`) has a horizontal gap of **`7..17` columns (`<= PL_SPAN`, or `6..17` when `inside = true` so `plLadder` `"step-off"` clearance `bMarked(cx + 2 * s, y)` always passes!)** from an existing tower's loft shaft (`base.hx0 - 4 .. base.hx0 + 14`), **strongly preferring Tower 1's `base.d` (ladder) side (`-250` score bonus) AND opposite ladder parity (`r.d === -base.d`, `-200` score bonus)** plus small `|r.P - base.P|`!
        - **Elevation leveling over uneven ground**: whenever a candidate `r` has `r.P > base.P`, also evaluate `plPlan(g, xa, W, d, ins, tops, base.P)` so Tower 2 rises level with Tower 1 when legs/ladder reach, unlocking immediate Floor-2 Sky Bridges.
        - Fallback to any legal base placement `>= 24` columns from existing base centres if no `7..17`-col spot fits.
     4. **Ground-Tier Base Broadening (`W = 19` preferred, on sound street tail!)**: for each finished floor-1 tower base `B` that has reached `level >= 2` (`!!loftAbove(g, B)`), compute `st = plStreet(g, B)` and target cap `maxLen = g.gw > 400 ? 3 : 2`. If `st.length < maxLen`, verify `tail = st[st.length - 1]` passes `plRouteSound(g, tail)` and extend `tail` outward via `plJoin(g, tail, 19, ...)` first (fallback `23`)—aligning `B_ext`'s 4-col outer shoulder directly under 19-wide Upper Wings above it.
     5. **Outward Upper-Tier High Street ("Sky Wing")**: if any finished upper deck `D` (`(D.level || 1) >= 2`, `!D.skyBridge`, `!plNext(g, D)`, growing **outward** `plGrow(D) === -rootBase.d`, and its root tower has `< 2` upper wings so far) has a valid `plFindWing(g, D)`, commit it!
     6. **Additional Wide-Valley Towers (#3..#5 on `1088`w)**: cap `PL_MAX_BASES = Math.max(2, Math.min(5, Math.floor(g.gw / 150)))`. Once `bases.length >= 2` and `< PL_MAX_BASES`, and existing towers have already had turns for Sky Bridges, base broadening, and Upper Wings, found additional towers using the same bridge-aligned search—so wide valleys build tall, winged, bridged twin towers EARLY rather than stamping 5 ground bases first!
5. **Homeless Villagers Choose Vertical Living (`build.ts:1489–1501`, `plFind`, `plFindJoin`, `loftHome`, `storeys.ts:sTry`)**:
   - **Claim vacant Sky Home plots first (`build.ts:1490`, BEFORE & OUTSIDE the `p.logs >= 4 && bHouses < B_HOUSES` ground-house gate!)**: inside `if (bWood(p) > 0.3)` (so both log-carriers AND board-carriers, even when `bHouses >= B_HOUSES`, can claim!), when `g.know.deck && !bHome(g, p) && !bOwnsSite(g, p) && !p.planCD && !bGoingUp(g)`, check for a finished sound vacant `"home"` deck (`!s.loft && !s.skyBridge && s.done && !(s.house && bSite(g, s.house)) && plRouteSound(g, s)`) within `LOFT_NEAR`; if found, claim it immediately via `plHouseOn(g, s, p)`!
   - **`loftHome(g, p)` (`lofts.ts:132`)**: filter `s.kind === "deck" && !s.skyBridge && Math.abs(s.cx - p.x) <= LOFT_NEAR` so Sky Bridges NEVER disable upstairs housing.
   - **`plFindJoin(g, fx, tops, upperOk)`**: skips `D.skyBridge || D.handH || D.handD`; for floor-1 decks (`!D.below && (D.level || 1) === 1`), calls `plJoin`; when `upperOk` is true and `(D.level || 1) >= 2`, explicitly dispatches to `plFindWing(g, D)` **and enforces outward growth `plGrow(D) === -rootBase.d`** (matching `plAmbition` Step 5 so homeless `plTry` never extends `L2` inward into the twin-tower Sky Bridge chasm!).
   - `plFind(g, fx)` (no `resident`) remains ground-tier `plFindJoin(g, fx, tops, false)`-first (preserves `test/platforms.js:326, 395, 417`).
   - `plFind(g, fx, resident)` (autonomous homeless villager): evaluates `loftHome(g, resident)` and `plFindJoin(g, fx, tops, true)`; prefers `loftHome` or an upper-tier wing (`level >= 2`) whenever an existing floor-1 street already has `>= 2` decks or a tower has vertical headroom.
   - `storeys.ts:sTry`: untouched when `!g.know.deck`; when `g.know.deck`, if `upstairs` (`loftHome(g, p)`) exists and either the village already has `>= 2` roof storeys or `upstairs` is closer than the candidate house, yield to `plTry`.

### 3.7 High-Altitude Flow, Navigation & Fall Safety (`peasants.ts`, `build.ts`, `paths.ts`)
- **Pathfinding `NAV_DROP` High-Fall Cap (`paths.ts:226–229, 300–303, 766`)**:
  - Helper `navDeepWater(g, x, y)`: returns `true` only if `y + 1 .. y + 4` are ALL `LIQUID` (4-cell deep water, matching `pDropBad`'s `wet >= 4` at `peasants.ts:1239` so 1–3 cell puddles never trick A* into stunning drops!).
  - In `navSidesQ` (`paths.ts:226`) and `navSides` (`paths.ts:300`): when `g.know.deck` is true, emit `NAV_DROP` for `d > 34` ONLY if `navStand(g, nx, ny + d) === 2 && navDeepWater(g, nx, ny + d)`, capping dry/shallow-puddle drops at `d <= 34`! (When `!g.know.deck`, preserve `d <= 76` identically for pre-deck determinism.)
  - In `pathDropOk` (`paths.ts:766`): when `g.know.deck` is true, use `var maxDrop = navStand(g, nx, fy + d) === 2 && navDeepWater(g, nx, fy + d) ? 76 : 34;` instead of `76` (exact parity with `navSidesQ`/`navSides` and `pDropBad`).
- **Fall Safety in `pStepX` (`peasants.ts:1236, 2030–2033`, strictly `g.know.deck`-gated for pre-deck determinism)**:
  - In `pDropBad(g, p, x, y)`: when `g.know.deck` is true, if `pGround(g, x, y + k)` is hit with `k > 34` (without hitting deep water `wet >= 4` first), return `true`; after the `k < 120 && y + k < g.gh - 1` loop exits, return `!!(g.know.deck && k > 34 && wet < 4)`.
  - In `pStepX` (`peasants.ts:2030–2033`):
    ```ts
    var dropOk = (p.navMove === "drop" || p.navMove === "walk") && pathDropOk(g, p, nfx, fy);
    if (p.navMove === "leap" || p.navMove === "abseil" || p.navMove === "swing") { pathStale(p); if (pTryGap(g, p, fx, Math.floor(p.y))) return false; }
    else if (!dropOk && pTryGap(g, p, fx, Math.floor(p.y))) return false;
    if (!p.fire && (g.know.deck ? !dropOk : !p.navMove) && pDropBad(g, p, nfx, fy)) { p.dir = -p.dir; if (g.know.deck && p.navMove) pathStale(p); return false; }
    ```
- **Builder Reach, Food Scan, Shelter & High-Altitude Task Timeouts (`build.ts`, `peasants.ts`, `platforms.ts`, `storeys.ts`)**:
  - `bSiteDistance`: apply `0.35` vertical weight to `(s.kind === "deck" && ((s.level || 1) > 1 || s.below || s.skyBridge)) || (s.kind === "house" && s.deck)`.
  - `bPrioSite`: use `bSiteDistance` so prioritized high decks draw builders properly.
  - `bTaskBuild` (applied at **BOTH `build.ts:972` AND `build.ts:992`**): use `limit = 9000` (instead of `6000`) for high sites: `(s.kind === "deck" && (s.P < 70 || (s.level || 1) >= 3)) || (s.kind === "house" && s.deck && s.F < 70)`.
  - **`bTaskSleep` (`build.ts:1540`), `bTaskHome` (`build.ts:1656`) & `bHide` (`build.ts:1675`)**: use `var highHome = !!(h.deck || (g.know.storey && sHouseOf(g, h)?.deck) || h.F < 90);` for the `3600`-tick climb timeout in BOTH `bTaskSleep` AND `bTaskHome` (covering `storey`-on-deck homes too!), and in `bHide` relax the vertical shelter threshold from `40` to `140` when `g.know.deck && highHome` so ground workers can still shelter in elevated sky homes during panics.
  - **`pFoodTask` (`peasants.ts:2724, 2731`), `pReachFood`/`pFieldFood`/`pGoCut` (`peasants.ts:2368, 2408, 2415–2429`) & `pTask` (`peasants.ts:2840`)**:
    - In `pFoodTask` and `pReachFood`, when `g.know.deck && Math.floor(p.y) < 90`, expand `pFind`'s vertical `far` to `160` AND pass the `12000`-node `navFind` budget inside `pReachFind`; in `pFieldFood`, pass `12000` when `g.know.deck && (Math.min(p.y, near.y) < 90 || Math.abs(h.y - near.y) > 40)` (covering both high-floor descents AND ground villagers climbing up to high gardens!).
    - Latch a persistent **`longTrip: !!(g.know.deck && Math.abs(p.y - t.y) > 40)`** flag on `"eat"` (`pFoodTask:2731`) and `"chop"` (`pGoCut:2408`) task creation, and in `pTask:2840` use `k.longTrip ? 3600 : (k.want ? 2400 : 900)` (giving ample `1088`w cross-valley descent margin and preventing mid-descent `pGiveUp` farm blacklisting!).
  - **Elevated deck-house flood bailing (`tidy.ts:229, 537`, `storeys.ts:462–490`)**:
    - Gate `tidy.ts:229` on `if (g.know.storey || g.know.deck)` so CURSOR-started deck houses before `STOREYS` bail cleanly too!
    - Helper `plOpenBailEdge(g, h)` for `h.kind === "house" && h.deck`: looks up `D = bSite(g, h.deck)`, checks both sides `dir ∈ [-1, 1]` to find an outer deck lip (`pourX = dir < 0 ? D.xa : D.xb`) open to the sky (no attached `plNext`/`joins`/`bridgeFrom`/`bridgeTo` on that side and no `inside` ladder hatch blocking `pourX`), returning `{ pourX, dir, aimX: dir < 0 ? Math.max(1, D.xa - 2) : Math.min(g.gw - 2, D.xb + 2), aimY: Math.min(g.gh - 2, D.P + 4) }` or `null`.
    - In `tBailDest` (`tidy.ts:537`): allow `into: "the yard"` for `(of.kind === "house" && of.deck && plOpenBailEdge(g, of))` alongside `of.kind === "storey"`.
    - In `sGardyloo` (`storeys.ts:462–490`): explicitly accept `t.kind === "house" && t.deck && t.done` alongside `storey`, NEVER read `s.d` or `s.fy` (which are `undefined` on houses!), walk the bailer smoothly out to `edge.pourX` (the outer lip of `D`, NOT requiring `bInside(h)`!), and throw shallowly outward (`{ x: edge.aimX, y: edge.aimY }` with `aimY = D.P + 4`), guaranteeing bailed droplets clear `D.xa`/`D.xb` into open sky across all deck widths (`19..31`) without re-wetting the deck!
  - **`plUnder` (`platforms.ts:582`)**: skip `s.skyBridge || (s.level || 1) > 1` so homeless villagers only nap "under the boards" beneath low floor-1 platforms, never on open ground 90 rows under a Floor-5 bridge.
  - **Join-ladder fire tracking (`storeys.ts:502, 521, 528, 535–545`)**: include `s.jl.cx` with exact row bounds (`s.jl.top - 3 .. s.jl.bot + 1`) alongside `s.lad` in `sIsLadder`, `sLadderHot`, `sOnLadder`, and `sLeapOff` for `s.kind === "deck"` — on a hanging `s.jl` (`jl.hang`), leap outward **`-s.d * 1.1` unconditionally for the full range `p.y >= s.jl.top - 3 && p.y <= s.jl.bot + 1`** (so climbers starting from the upper deck at `p.y = s.jl.top - 1` leap outward past the burning ladder toward the lower deck rather than back into the upper wall!).
  - **High-altitude bailing & cistern refill budgets (`tidy.ts:1897`, `lofts.ts:460–464`)**: pass the `12000`-node search budget to `tCanGet` (`tidy.ts:1897`) when `g.know.deck && (y < 90 || Math.abs(y - here.y) > 35)` and to `loftBank` (`lofts.ts:460–464`) when `here.y < 90 || stop.P < 90 || Math.abs(stop.P - here.y) > 35` so high-deck bailing and cistern refill paths resolve cleanly!
- **Pathfinding Search Budget & Dynamic Heap Sizing (`paths.ts:460, 609, 612`)**:
  - In `navFind` (`paths.ts:460`), size `g.navHeapI` / `g.navHeapF` to `var needHeap = Math.max(NAV_CAP, max) * 24; if (!g.navHeapI || g.navHeapI.length < needHeap) { g.navHeapI = new Int32Array(needHeap); g.navHeapF = new Float32Array(needHeap); }` so `12000`-node searches on wide `1088`w valleys NEVER silently truncate the priority queue!
  - In `pathGo`, compute `var cap = here && g.know.deck && ty != null && (Math.abs(ty - here.y) > 35 || Math.min(here.y, ty) < 85) ? 12000 : NAV_CAP;` (null-guarding `here` AND strictly preserving `NAV_CAP = 4000` for pre-deck / ground-level pathing) and pass `cap` to **BOTH** `navFind` calls (`paths.ts:609` and `paths.ts:612`).

---

## 4. Verification Plan (Mapped to the Four Criteria)

1. **Vertical Ambition & Skyline Use**:
   - Run 50,000–75,000-tick hands-off headless simulations across Seeds `1, 7, 11` (and extra seeds e.g. `2, 5`) at `272`-wide and Seeds `1, 7` at `1088`-wide.
   - Verify concrete autonomous vertical growth over baseline: villages reaching `storey` discover `deck` naturally, reach `maxLvl >= 4` and `minP <= 55` (and `summit` in thriving seeds), and **autonomously** produce Sky Gardens, Upper Wings, twin towers (opposite parity on ladder side, leveled over uneven terrain), 3-deck ground-street broadening on `1088`w, and high-altitude Sky Bridges without cursor input.
   - Verify Seed 3 remains completely plain (0 decks, `!plReady`) before `storey` (preserving `test/platforms.js:175` & `test/storeys.js:125`) and climbs ambitiously once `storey` is known.
   - Capture live browser screenshots of thriving multi-tier vertical villages at both widths.
2. **Lived-In Utility & Peasant Flow**:
   - Automated tests in `test/lofts.js` & `test/platforms.js`:
     1. Discovery right after a storey finishes when 0 peasants are homeless (`plSomewhere` fallback) AND verifying hut-only crowded villages do NOT spuriously trigger `plReady`/`sStep` spark (`test/storeys.js:226` protection).
     2. Sky Garden paid build, glass/stone shortage fallback (`1` glass pane `< 3`, deposited glass in `s.stock.glass` NOT overwritten, **`1088`w map with glass/stone at `dx = 140, dy = 120` where pure geometric distance >= 170**, **both stone deck AND sky house (`bHousePlan`) NOT prematurely unstoned at `build.ts:986`, `plStep`, or `sNoPane` when a `stone` loft holds stone OR a `"fetch"` / `prio` carrier is in transit or descending after `bJoin`, and `0.5`-stone pile preserved**, empty stone), **abandoned Sky Garden `loftCrumble` leaving zero floating `MAT.GLASS`**, altitude/water growth, `"the first wheat ripened"` feed message, direct eating (`loftMeal`), and garden→pantry sheaf harvest (`fromGarden` before `loftField`, `pLeg`, `k.stop` refresh, `loftFree` exclusivity, `n <= 0` guard, exact grain conservation on interruption).
     3. Sky Bridge (level, stepped, height-delta `> PL_STEP` hanging ladder, AND uneven-elevation `|B1.P - B2.P| = 3` twin towers with outside ladders, **plus attached-end refusal & mid-pier `onHouses` protection**) built by peasants (including `PL_PH_TOP` corbels guarded on both rows `P+1` & `P+2`), walked across between two towers to bed/work, while leaving BOTH towers able to keep stacking all the way to `summit` (row 1) AND verifying `loftHome` continues working with a finished Sky Bridge present, **plus `sLeapOff` on a burning `hang = true` join ladder from `p.y = s.jl.top - 1` leaping outward (`-s.d`)**.
     4. Upper-tier High Street ("Sky Wing") branching off `L2`/`L3` even when `loftAbove(g, D)` already exists (clearing lower loft store roofs by 14 rows, **and bare/bridge overhead clearances using `s.P` not `s.y0`**), **Floor-3 Sky Wing leg reach (`PL_UPPER_LEG = 44`) over a home-`L2` / stepped-down `B1_ext`**, **peasant-built `+2`/`+3` downward-stepped Sky Wing (verifying the `e.rd` reach fix)**, **lofts stacked on an Upper Wing verifying `loftRun`, `SUPPER` (staying on shaft landing with `plRootWheel` 2x speed, zero abort!), `loftCounter`, `loftService` requiring `plRouteSound`**, **`plHouseOn` blocked when `B1_ext`'s root `B1` is under repair**, **`bPick` claiming vacant Sky Homes when `bHouses >= B_HOUSES` or `logs < 4`**, 3-deck ground-street broadening on `1088`w, refused over an adjacent tower trunk's vertical shaft, occupied sky cottage, and `plRouteSound` closing/reopening when Tower 1 is damaged and mended.
     5. High-altitude fall-safety, timeout, bailing & nav tests on floor 5–7 (`p.ropeCD = 9999`): (a) unrouted wanderer, (b) routed peasant with stale route/overshoot, (c) routed peasant with failed `leap`/`abseil`, (d) routed peasant descending from floor 5 to ground (verifying ladder descent and zero `NAV_DROP` stuns or fall deaths, **plus `NAV_DROP > 34` blocked over a 2-cell puddle while allowed over 4+ cell deep water**), (e) horizontal Floor-5-to-Floor-5 pathing across twin towers, (f) **Floor-5–7 `bTaskHome`/`bTaskSleep` (including `storey`-on-deck homes), `pReachFood` (>4000 nodes), and peckish (`!k.want`) `eat` descent taking > 900 ticks completing without timeout or farm blacklisting (`k.longTrip`)**, (g) **elevated deck-house puddle bailing (`sGardyloo` with `g.know.deck && !g.know.storey` on both `W = 19` and `W = 23` decks) verifying droplets clear `D.xa`/`D.xb` into open sky without re-wetting the deck**, (h) `navSidesQ === navSides` parity with `g.know.deck = "TEST"`, and (i) winter fuel + Hill-cargo (`tradeLoose`) protection in `plSpareBoards` + small-village (`bAlive <= 5`) timber cut (`pGoCut`) + valley-wide timber fallback when `LOFT_NEAR` is bare.
   - **Soak harness (`harness/soak.js`)**: explicitly add `--gw` flag and vertical/loft invariants (`p.task.loft`, `p.task.fromGarden`, `p.task.stop`, `p.task.work` valid site refs, `s.bins` non-negative/finite, zero dangling `deck`/`below`/`joins`/`bridgeFrom`/`bridgeTo`/`onDecks`/`onHouses` outside `handH || handD || plHeldAncestor`, zero fall deaths from decks, skyline metrics `maxLvl`/`minP`/gardens/wings/bridges) directly into `harness/soak.js`, then run **`node harness/soak.js --seeds 1-8 --ticks 60000 --fail-on-stuck`** (plus `--preset rich` AND `--gw 1088` multi-seed soak) verifying zero stuck peasants, zero fall deaths, and bounded `slowestChunk` frame time!
3. **Architectural Readability & Pleasand Consistency**:
   - Automated tests verifying: zero leg/ladder/door/roof/wonder collisions, `plCarries` & `cursor.ts:290` raze reason + top-down `raze` across towers + upper wings + sky bridges + **houses AND multi-storey stacks (`H -> S1 -> onHouses`) bearing platform legs (blocked in both `curRaze` on `H` and `handCan`)**, **ladderless orphaned `B1_ext` cascading removal + `plRouteSound` requiring `lad >= 0` + 2-pass `plStep` on `g.tick % 600 === 0` + floor-1 `joins` `loftCrumble`**, abandonment crumbling with zero orphan rungs or floating glass, Hand lifting/dropping a deck supporting a wing or bridge (`test/hand.js` + new test), CURSOR card bounds (`b.y + b.h < PLAY_B`) and dimmed refusal tooltips at `272` and `1088` widths (plus compact viewport check) for `+ GARDEN`, `+ WING`, `+ BRIDGE` + clean Sky Bridge card + `FLOOR N` upper-wing hover readout, and exact save/reload hash equality mid-bridge and mid-garden.
   - Visual inspection of live browser screenshots for crisp pixel art, grounded bridges/gardens/trestles, and clean cards.
4. **Simulation Integrity & Verification**:
   - Full `./scripts/verify.sh` gate (covering bounds-checked WASM build + `PLEASAND_REQUIRE_CHECKED=1 node test/run.js wasm`, `heat:`, `shortcuts`, release WASM build, `npm run typecheck`, full `npm test` including `test/platforms.js`, `test/lofts.js`, `test/storeys.js` lines 204, 250 & 376, `test/hand.js`, `test/nav.js`, `node harness/cli.js selftest`, `npm run build`, and `node scripts/smoke-dist.js`)!
