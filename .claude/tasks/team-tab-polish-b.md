# Team-tab polish, slice B: depth-chart tiles (backups, injured, owners), tile hierarchy, contrast and spacing, two slice-A carry-overs

Review depth: light — view-only presentation change to the depth chart (shared by both surfaces), one popover class and one field read by the usage list. It does not touch `projectedPPG`, the dynasty score, `factors`, scoring or rescoring, a `CR-NN` site (`marketWindowStats.js` is read, not edited; the new read is the per-player `gp` field, not a `WINDOW_TOTAL_KEYS` key), domain state, a hook, a dependency, the `playerRows` pipeline, a cache TTL or `projectionSnapshot.js`. No token value changes; no new token.

Session 2 runs on **sonnet**, effort medium, inside `sleeper-dashboard/`. Base: `5a4c3c3`. Visual change on **two surfaces**: run the app from `.claude/launch.json` (done-definition step 6), check the pop-up's Team tab and `/teams/<abbr>?view=depth` at ≥1180px and below, with a deep backfield/WR room and a team with an injured (IR/Out) skill player off the depth chart, then stop the server.

## Binding (Anton, 2026-12-05 — verbatim)

- The second string etc. should also be shown as their tile with picture. Can be a bit smaller than starters maybe, but ideally not.
- The different stats we show for each should be better distinguishable — not just look like a random list of stats.
- Generally there is still too much empty space between the player tiles, the contrast between the background and the player tiles is too little, and the font doesn't pop enough.
- Generally all stats shown on this page don't look that clean.
- Accepted 2026-12-05 (Claude.ai proposal): backups as tiles the same width as starters but one line shorter; three deep visible per position, the rest behind a "+n" expander; injured players as dimmed tiles; stat order tier-chip position rank → points → Age/Snaps/Dyn → owner footer; owner on every backup with Free agent visible; contrast scoped to the depth chart, not global tokens.

**Both surfaces, intended.** `teams/DepthChart.jsx`, `teams/OffenceFormation.jsx` and `teams/UsageSplit.jsx` render in the pop-up's Team tab (`dp/DepthSection.jsx`) and the team page's depth view (`teams/TeamDetail.jsx`, `?view=depth`). Every change lands on both.

## Out of scope

Defence / special-teams slot cards (`SlotCard`, `FantasyEntry`, `Backups`, `OlOtherCard` unchanged; the K card keeps its layer); lineman content (photo, last name, slot); Environment (slice C); Overview (slice D); usage-list layout beyond D8; global theme tokens (no `--color-*` value changes); `buildOffChartSkill`, `buildDepthChart`, `buildOwnerIndex`, `marketWindowStats.js`, `TeamDetail.jsx`, `DepthSection.jsx`; scoring.

## Facts checked at planning time (live source at `5a4c3c3`)

1. `DepthChart.jsx` builds `facts` with `buildStarterFacts({ ids: FORMATION_FANTASY_SLOTS.flatMap(code => (chart.slots[code] ?? []).map(e => e.id)), lines, windowStats, playersMap, playerRows })` — **every** slot entry's id, backups included (confirmed). `offChart = buildOffChartSkill(...)` ids are not in it. `OffChartLine` (same file) renders `<p data-testid="dc-offchart">Injured: …</p>` with `dc-offchart-<id>` buttons, `MICRO_CHIP` position and `dc-offchart-injury-<id>` (title = status · body part). `Fragment` and `MICRO_CHIP` are imported only for it.
2. `OffenceFormation.jsx` `Starter`: headshot `w-9 h-9`, name `text-[13px] font-semibold text-dp-text` (`dc-player-<id>`, inner span `overflow-hidden text-ellipsis`, `title`), injury `dc-injury-<id>`, `dc-rank-<id>` = `` `${position}${posRank} · ${points.toFixed(1)} pts` `` or `—` (needs both), `dc-meta-<id>` = `Age N · NN% snaps · Dyn N` (QB: no snaps), `OwnerLine` when `ownersKnown`. Card `bg-dp-card border-dp-border px-2.5 py-2`, subject `ring-2 ring-dp-text border-dp-border-raised` + `data-subject="true"` on `dc-card-<id>`.
3. `SlotBlock` backups: text rows `{i + 2} <NameButton dc-player-<id>>` plus `" Your team"` only for the user's own; **no owner name, no Free agent, no ring** for a backup.
4. `OwnerLine({ id, owner, myTeamName })` → `dc-owner-<id>`: `Your team` (`text-dp-accent`) / owner / `Free agent` (`text-dp-muted`). Rendered only when `ownersKnown` (`rosterTeams != null`).
5. Tier scale: `dp/tierScale.js` `TIER_TEXT = { top12: 'text-dp-scale-5', top24: 'text-dp-scale-4', rest: 'text-dp-muted' }`; bands from `utils/overviewPerformance.js` `finishBand(finish)` (`<= 12` top12, `<= 24` top24, else rest). `FactStrip` colours a rank with `TIER_TEXT[item.band]`; `OverviewUsage` with `TIER_TEXT[finishBand(rank)]`.
6. `buildWindowStats` (`marketWindowStats.js:188–202`) carries per player `gp` = Σ `row.gamesPlayed` over the window's seasons (the same rows `totals` sums) and `basisGp[metric]` (weeks behind the share). The depth-chart window is one season.
7. `DefinitionPopover` panel (`role="dialog"`) sets no font weight on its root; term div `font-semibold`, gloss div none → the gloss inherits the trigger's ancestor weight (the slice-A titles are `font-semibold`).
8. `src/index.css:288–292`: `.dc-formation` stacked `row-gap: 16px`; ≥1180px `column-gap: 10px; row-gap: 14px`, columns `repeat(2, minmax(120px, 160px)) max-content repeat(2, minmax(120px, 160px))`, areas `"lwr . ol te rwr" ". swr qb . ." ". . . rb ."`. Formation card `bg-dp-card-quiet border-dp-border rounded-[12px] p-4`; tiles `bg-dp-card` (`#0e1014`) on `#0b0d11`, border `#1e222a` — near-identical grounds.
9. `popupTypeFloor.test.js` forbids `text-[9–11.5px]` literals in all three `teams/` files and `DefinitionPopover.jsx`; sub-12px only via `MICRO_LABEL` / `MICRO_CHIP`.
10. `depthChartShared.test.js` (22): `UsageSplit` and `OffenceFormation` imported only by `teams/DepthChart.jsx`.

## Design decisions (fixed)

### D1 — Shared tile pieces in `OffenceFormation.jsx`
New constants and helpers (file-local):
- `TILE = 'rounded-[10px] border bg-dp-chip text-left'`; border `border-dp-border-raised`; subject adds `ring-2 ring-dp-text`. **Token choice:** `--color-dp-chip` (`#1a1d24`) on the formation ground `--color-dp-card-quiet` (`#0b0d11`) with `--color-dp-border-raised` (`#2a2e37`) — existing tokens, clear separation; no new token, no value changed. (Accepted cost: a missing headshot's `bg-dp-chip` placeholder blends into the tile; the layout box stays.)
- `RankChip({ id, fact })`: renders only when `fact?.posRank != null && fact?.position != null`: `<span data-testid={`dc-rank-${id}`} className={`font-dp-mono ${RANK_TEXT} font-semibold leading-none rounded-[4px] border border-current px-1 py-0.5 ${TIER_TEXT[finishBand(fact.posRank)]}`}>{fact.position}{fact.posRank}</span>`. Imports `TIER_TEXT` from `../dp/tierScale` and `finishBand` from `../../utils/overviewPerformance`; **no threshold literal** in the file.
- `Points({ id, value, size })`: `<span data-testid={`dc-points-${id}`} className="font-dp-mono font-semibold text-dp-text leading-none">` — `size` `'lg'` → `text-[17px]`, `'sm'` → `${RANK_TEXT}`; content `value.toFixed(1)` then `<span className="text-xs font-normal text-dp-text-4"> pts</span>`; `value == null` → `—` (no unit). textContent is exactly `"123.4 pts"` or `"—"`.
- `OwnerLine`: unchanged API; classes become `text-xs border-t border-dp-border-raised mt-1.5 pt-1 truncate` + `text-dp-accent` (mine) or `text-dp-text-4` (owner name and `Free agent` — one step up from `text-dp-muted`, it carries a value). `title` = the visible text.
- `InjuryCode({ testId, entry })`: today's span (`font-dp-mono text-xs text-dp-down-text`, title status · body part), extracted; used by starter, backup and injured tiles.

### D2 — Starter tile (`Starter`)
Values and sources unchanged — `buildStarterFacts` is the only source. Root keeps `dc-card-<id>`, `data-subject`, ring. Classes `${TILE} w-full px-2 py-1.5`. Anatomy, top to bottom:
1. Top row `flex items-center gap-2`: `PlayerHeadshot sizeClass="w-10 h-10" shapeClass="rounded-[8px]"`; name column `min-w-0 flex flex-col gap-1`:
   - line 1: `NameButton dc-player-<id>` (title, inner `block overflow-hidden text-ellipsis` span kept) with `text-[14px] font-bold text-dp-text`, then `InjuryCode dc-injury-<id>`;
   - line 2: `flex items-baseline gap-1.5`: `RankChip`, then `Points size="lg"`.
2. Stats row `data-testid="dc-meta-<id>"`, `mt-1.5 grid gap-1` with `grid-cols-3` (`grid-cols-2` for a QB): columns `Age` · `Snaps` · `Dyn`, each `<div data-testid="dc-age-<id>|dc-snaps-<id>|dc-dyn-<id>">` = label `<div className={`${MICRO_LABEL} text-dp-muted`}>` + value `<div className="font-dp-mono text-xs text-dp-text-2">`. Values: `fact.age ?? '—'`; `Math.round(snapPct*100) + '%'` or `—`; `Math.round(dyn)` or `—`. **QB: no Snaps column at all** (`fact?.position === 'QB'`, as today).
3. `{ownersKnown && <OwnerLine …/>}`.

Rank chip and points are now independent (chip needs `posRank`, points need `points`); today both rendered `—` unless both existed. No value is invented either way.

### D3 — Backup tiles (`BackupTile`), three deep, `+n more`
- Every `entries[i]` with `i ≥ 1` in a QB/RB/LWR/SWR/RWR/TE slot renders `BackupTile` instead of today's text row: root `<div data-testid={`dc-backup-${id}`} data-subject=… className={`${TILE} w-full px-2 py-1.5 …ring`}>`; top row = headshot **`w-10 h-10`, same as the starter** (Anton: "ideally not" smaller; the hierarchy comes from the missing stats row and the smaller points) + name column: line 1 `NameButton dc-player-<id>` `text-[13px] font-semibold text-dp-text-2` (title, clipped span) + `InjuryCode dc-injury-<id>`; line 2 `flex items-baseline gap-1.5`: depth number `<span data-testid={`dc-depth-${id}`} className="font-dp-mono text-xs text-dp-muted">#{i + 1}</span>`, `RankChip`, `Points size="sm"`. Then `{ownersKnown && <OwnerLine …/>}` — **every backup** shows owner / `Your team` / `Free agent`. No stats row (one line shorter than the starter).
- Facts: `facts.get(id)` — the same map the starter reads (fact 1); no second derivation.
- Ring: `subject = subjectId != null && id === subjectId` → `ring-2 ring-dp-text` + `data-subject="true"`.
- `SlotBlock` owns `const [expanded, setExpanded] = useState(() => subjectId != null && entries.slice(1 + VISIBLE_BACKUPS).some(e => e.id === subjectId))` — collapsed on mount, **except** when the pop-up's subject is one of the hidden entries (3rd string or deeper), so his ringed tile is always visible; state local to the slot. `VISIBLE_BACKUPS = 2` (`// Anton-approved 2026-12-05: starter + two backups visible.`). Backups list `<div className="flex flex-col gap-1 mt-1">`: `entries.slice(1, expanded ? undefined : 1 + VISIBLE_BACKUPS)`; when `entries.length - 1 > VISIBLE_BACKUPS`, a `<button type="button" data-testid={`dc-more-${code}`} aria-expanded={expanded} className="text-xs text-dp-text-4 hover:underline self-start">` reading `+{n} more` (n = hidden count) collapsed, `Show fewer` expanded. Below 1180px the backups stay under the starter in its column (as today).

### D4 — Injured row (`InjuredRow`, inside `OffenceFormation`)
- `OffenceFormation` gains prop `injured = []` (DepthChart passes `offChart`). Delete `OffChartLine` from `DepthChart.jsx` and its `Fragment` / `MICRO_CHIP` imports (keep `MICRO_LABEL`, `injuryShort` — still used by `SlotCard`/`FantasyEntry`).
- Rendered inside the formation card **after** the `dc-formation` grid, only when `injured.length > 0`: `<div data-testid="dc-offchart" className="mt-3 pt-3 border-t border-dp-border">` + label `<div className={`${MICRO_LABEL} text-dp-muted mb-1.5`}>Injured</div>` + `<div className="flex flex-wrap gap-2">` of tiles in `injured` order (exactly `buildOffChartSkill`'s list).
- Tile `dc-injured-<id>`, `w-[160px]`, `${TILE} px-2 py-1.5`, ring + `data-subject` when the subject; **header row at full opacity**: `<span className={`${MICRO_CHIP} text-dp-text-4`}>{position}</span>` + `InjuryCode dc-offchart-injury-<id>`; **body** `<div data-testid={`dc-injured-body-${id}`} className="opacity-60">` = headshot `w-10 h-10` + name column (`NameButton dc-offchart-<id>`, `text-[13px] font-semibold text-dp-text-2`; line 2 `RankChip` + `Points size="sm"`) + `OwnerLine` when `ownersKnown`. The injury code is outside the dimmed body. No depth number.
- `DepthChart` facts: `ids: [...FORMATION_FANTASY_SLOTS.flatMap(…), ...offChart.map(e => e.id)]`, `offChart` added to the memo's deps. Nothing else derived.

### D5 — Spacing and the wide field (`src/index.css`, `OffenceFormation.jsx`)
Backups as tiles make the LWR/TE/RWR columns three tiles tall. With today's areas the first grid row grows to the tallest column and SWR/QB/RB start below it — **more** empty space. So the wide layout lets the outside columns span both rows and puts QB and RB side by side under the line:
```css
.dc-formation { display: grid; grid-template-columns: 1fr; row-gap: 10px;
  grid-template-areas: "qb" "rb" "lwr" "swr" "rwr" "te" "ol"; }
@media (width >= 1180px) { .dc-formation { column-gap: 8px; row-gap: 10px; justify-content: safe center; align-items: start;
  grid-template-columns: repeat(2, minmax(120px, 160px)) repeat(2, minmax(120px, max-content)) repeat(2, minmax(120px, 160px));
  grid-template-areas: "lwr . ol ol te rwr" "lwr swr qb rb te rwr"; } }
```
(Keep the comment above the rule; the media query stays literal.) Row 1 is the OL block's height; row 2 starts right under the line rank. The OL area spans the two middle columns; QB and RB `SlotBlock`s keep `dpwide:max-w-[160px] dpwide:justify-self-center`. Stacked order unchanged.
- Formation card `p-4` → `p-3`. `SlotBlock` `gap-3` → `gap-2`. Starter/backup tile padding `px-2.5 py-2` → `px-2 py-1.5`. OL `flex … gap-1.5` unchanged.
- `OlBlock`: `bg-dp-card border-dp-border` → `bg-dp-chip border-dp-border-raised` (same contrast as the skill tiles); content unchanged.
- Line of scrimmage: today `top-[24px]` = 22px into the OL photos + 2px padding. Tiles' `py-1.5` and the OL card's `pt-1.5` are unchanged relative to the OL photo, so keep `top-[24px]`; Session 2 confirms it still crosses the OL photos and WR tiles at 1180px, and adjusts only that number if not (deviation, report it).

**Measurements.** From source (before → after): stacked row gap 16 → 10px; wide column gap 10 → 8px, row gap 14 → 10px; formation card padding 16 → 12px; tile padding 10×8 → 8×6px; headshot 36 → 40px; tile ground `#0e1014` on `#0b0d11` → `#1a1d24` on `#0b0d11`, border `#1e222a` → `#2a2e37`; name 13px semibold → 14px bold; points 13px in a text line → 17px mono semibold. **Session 2 measures** with `getBoundingClientRect` on `/teams/<deep team>?view=depth` at 1180px and 1440px, at base (`git stash` is forbidden — measure on a checkout of `5a4c3c3` in a separate worktree or before editing) and after: `dc-formation` width × height, `dc-card-<LWR starter>` height, gap between the QB starter tile's bottom and the OL block. Record the numbers in the hand-back; no overlap at 1180px (no two `dc-slot-*` rects intersect) and no horizontal page scroll on the team page at 1180px.

### D6 — Line ranks stay neutral
The tier scale's meaning is a fantasy starter tier (top 12 = a 12-team league's QB1/WR1s). On a 1–32 team rank the cuts land at 37.5% / 75%: a 12th-ranked line (above median) would share the top colour with 1st, and 25th would go grey. Both ranks are also `PROVISIONAL(heuristic)` proxies, and colouring a heuristic like a verdict conflicts with that tag's rule. `LineRankItem` is unchanged.

### D7 — `DefinitionPopover` panel at normal weight
Add `font-normal` to both branches of the dialog root's `className` (`fixed …` and `absolute …`). The term div keeps its explicit `font-semibold`; the scope span keeps `font-normal`. Effect at other call sites: a panel already at normal weight (every trigger outside a bold ancestor — FactStrip labels, Market headers, Environment rows, …) is unchanged; panels under a bold ancestor (the slice-A Usage / Depth chart / Environment titles, any other bold heading) lose the inherited bold — the intended fix. Other inherited properties (case, tracking, alignment) are not touched in this slice.

### D8 — Usage list: games played after the count
- `buildUsageSplit` candidates gain `games: Number.isFinite(stats?.gp) ? stats.gp : null` (`gp` is the window's games played — the same season rows `totals` sums, so it is the count's basis; `basisGp` is the share's basis and is not used). One-line comment saying so. Selection, sort, `others`, `scale` unchanged.
- `UsageSplit` value text: `pct(share)` + (`count != null && unit` ? `` ` · ${count} ${unit}` `` : '') + (`games != null` ? `` ` · ${games} g` `` : ''). **Fantasy points (no count): share and games** (`13% · 6 g`) — games is a real read and explains a low share as well. Widen the value span `w-24` → `w-32` so `13% · 133 RZ tgt · 17 g`-length strings fit; Session 2 checks one long value does not wrap at 375px (if it does, `whitespace-nowrap` on the span is allowed; report).
- Ranking by share unchanged.

## Files

- `src/components/teams/OffenceFormation.jsx` — D1–D5, header comment (tiles, three deep, injured row).
- `src/components/teams/DepthChart.jsx` — D4 (facts ids, `injured` prop, delete `OffChartLine`), header comment ("listed by name" → injured tiles).
- `src/components/teams/UsageSplit.jsx` — D8.
- `src/utils/depthChartStats.js` — D8 (`games`), the `buildUsageSplit` comment.
- `src/components/dp/DefinitionPopover.jsx` — D7.
- `src/index.css` — D5 (`.dc-formation` only).
- Tests and docs below.

## Provisional tags

None added or removed. `LineRankItem`'s and `UsageSplit`'s tags stay where they are. Paste `grep -rn "PROVISIONAL(" src/` into the hand-back.

## Copied definitions

None. Tier colours come from `TIER_TEXT[finishBand(rank)]` (imports, not copies); games played is `windowStats.gp` as stored.

## Tests

Each: what it asserts, the defect it catches, the red step. Run each red step, see it fail, revert. Fixtures: extend `DepthChart.test.jsx`'s `pm` only inside the new tests (spread `{ ...pm, … }`), so existing tests keep their fixture.

### Updated existing tests
- **U1 `teams/DepthChart.test.jsx` T6**: replace the regex with: `dc-backup-qb2` precedes `dc-backup-qbN` (`follows`), `dc-depth-qb2` text `#2`, `dc-depth-qbN` text `#3`, both inside `dc-slot-QB`, starter `dc-card-qb` precedes both. *Fails if* backups lose depth order or numbering. *Red:* sort backups by name.
- **U2 T7**: `dc-owner-wr` class `text-dp-text-4` (was `text-dp-muted`); `dc-owner-qb2` text `Your team`, class `text-dp-accent`; `dc-owner-qbN` text `Free agent`; `getAllByText('Your team')` still length 3 (qb, qb2, fb). Drop the `parentElement.textContent` line. *Fails if* backups lose the owner line or the owner colour is not stepped up. *Red:* render `OwnerLine` only for starters.
- **U3 T10**: `dc-snaps-qb` is null and `dc-meta-qb` has two children; `dc-snaps-wr` text contains `88%`; `dc-dyn-wr` text contains `—`; `dc-age-wr` exists. *Fails if* a QB gets a Snaps column or the columns lose their values. *Red:* drop the QB check.
- **U4 test 13 (names the slot-less player)** → **injured tiles**: `dc-offchart` contains label `Injured`; tile ids (`[data-testid^="dc-injured-"]` minus `-body-`) equal `buildOffChartSkill({ playersMap: withHurt, abbr: 'KC' }).map(e => e.id)`; `dc-injured-hurt` text contains `WR`; `dc-offchart-injury-hurt` text `IR` and is **not** inside `dc-injured-body-hurt`; `dc-injured-body-hurt` has class `opacity-60`; no `Mapped Tackle` / `Healthy Receiver`; clicking `dc-offchart-hurt` calls `onOpenPlayerDetail('hurt')`; `dc-offchart` is inside `dc-formation`'s parent card (`closest('.rounded-\\[12px\\]')` equals the formation card) — i.e. rendered by `OffenceFormation`. *Fails if* the text line survives, the list is not `buildOffChartSkill`'s, the tile is not dimmed or the code is dimmed. *Red:* put `InjuryCode` inside the dimmed body.
- **U5 test 13 (no line)**: unchanged assertion (`dc-offchart` null) — keep; also `queryByText('Injured')` null.
- **U6 `dp/PlayerDetailModal.depth.test.jsx` test 15**: `dc-rank-wr1` text `` `WR${railRank}` ``; `dc-points-wr1` text `` `${points} pts` ``. *Fails if* rank or points stop being the rail's. *Red:* pass `lines` from `seasonLinesFromCareer` for the live window (as before).

No change needed (verify green): `OffenceFormation.test.jsx` (long name keeps title and clipped span; OL photos), `UsageSplit.test.jsx` (fixtures carry no `gp`, so no `· g`), `depthChartStats.test.js` 3/4/N1/N2, `PlayerDetailModal.depth.test.jsx` 16 (backups use `dc-backup-`, not `dc-card-`), `DefinitionPopover.test.jsx`, `depthChartShared.test.js`, `popupTypeFloor.test.js`.

### New tests
- **N1 `DepthChart.test.jsx` — a backup is a tile from buildStarterFacts**: `pm` + `wr2` (LWR order 2), `careerStats` giving `wr2` a season row; assert `dc-backup-wr2` contains an `img[data-testid="headshot"]` (or `headshot-fallback`), `dc-rank-wr2` and `dc-points-wr2`, and their text equals `` `${f.position}${f.posRank}` `` / `` `${f.points.toFixed(1)} pts` `` where `f = buildStarterFacts({ ids: ['wr2'], lines: seasonLinesFromCareer(careerStats[2025]), windowStats: depthChartWindowStats(…), playersMap, playerRows: null }).get('wr2')`; `dc-backup-wr2` has no `dc-meta-wr2`. *Fails if* backups fall back to the text list or read a second derivation. *Red:* render backups as `{name}` text rows (today's markup).
- **N2 `DepthChart.test.jsx` — backup owners**: backup `qbN` on no roster → `dc-owner-qbN` `Free agent`; `qb2` → `Your team`; with `rosterTeams: null` no `dc-owner-qb2` / `dc-owner-qbN` and no `Free agent` text. *Fails if* a backup misses its owner or shows one before rosters load. *Red:* `ownersKnown` ignored for backups (always render).
- **N3 `DepthChart.test.jsx` — three deep, +n more**: QB slot with 5 entries (orders 1–5): `[data-testid^="dc-backup-"]` inside `dc-slot-QB` = 2, `dc-more-QB` text `+2 more`, `aria-expanded="false"`; click → 4 backups, text `Show fewer`; click `dc-unit-defense` then `dc-unit-offense` (remount) → 2 backups and `+2 more`. A slot with 3 entries has no `dc-more-*`. *Fails if* all backups show, the count is wrong, expansion fails or state survives remount. *Red:* `VISIBLE_BACKUPS = 3`; separately lift `expanded` into `DepthChart`.
- **N4 `OffenceFormation.test.jsx` — tier chip follows finishBand**: render one slot per rank 12, 13, 24, 25 (facts map with `posRank` and `position: 'WR'`); each `dc-rank-<id>` has class `TIER_TEXT[finishBand(r)]` **and** the literal `text-dp-scale-5`, `text-dp-scale-4`, `text-dp-scale-4`, `text-dp-muted` respectively; plus a source check: `OffenceFormation.jsx` imports `finishBand` and matches no `/[<>]=?\s*(12|13|24|25)\b/`. *Fails if* thresholds are copied or off by one. *Red:* `posRank < 12 ? 'top12' : …` inline.
- **N5 `OffenceFormation.test.jsx` — QB starter**: QB with facts → `dc-snaps-<id>` null, `dc-age-` and `dc-dyn-` present; same facts as RB → `dc-snaps-` present. *Fails if* the QB grows a Snaps column. *Red:* drop the QB branch.
- **N6 `OffenceFormation.test.jsx` — injured tiles**: `injured=[{id:'h1',…,position:'WR',injuryStatus:'IR'}]`, facts for `h1` → `dc-rank-h1`/`dc-points-h1` render; empty `injured` → no `dc-offchart`. *Fails if* injured tiles skip facts or the row renders empty. *Red:* omit `RankChip` from the injured tile.
- **N7 `PlayerDetailModal.depth.test.jsx` — subject ring as backup and injured**: context `playersMap` adding `wrS` (DAL, LWR order 2) and `wrI` (DAL, WR, no depth slot, `injury_status: 'IR'`); open `wrS` → the only `[data-subject="true"]` is `dc-backup-wrS`, with `ring-2`; open `wrI` → it is `dc-injured-wrI`, with `ring-2`. *Fails if* the ring is starter-only. *Red:* compute `subject` only in `Starter`. Then a deep subject: add `wr3`, `wr4` (DAL, LWR orders 3, 4) and open `wr4` → `dc-more-LWR` has `aria-expanded="true"`, `dc-backup-wr4` is present and ringed; opening `wr1` with the same fixture → `aria-expanded="false"` and no `dc-backup-wr4`. *Fails if* a 4th-string subject's tile is hidden behind the expander, or the slot opens for a non-hidden subject. *Red:* `useState(false)`. (Add an optional context argument to `renderModal`.)
- **N8 `PlayerDetailModal.depth.test.jsx` — pop-up renders the tiles**: with `wrS` as above, opening `wr1`: `dc-backup-wrS` with `dc-points-wrS` and `dc-owner-wrS` (`Free agent`, `rosterTeams: []`) inside `body-panel-team`. *Fails if* the pop-up path lacks the new tiles. *Red:* as N1.
- **N9 `teams/TeamDetail.test.jsx` — team page renders the tiles**: depth-view `playersMap` + `q2` (QB order 2) → `dc-card-q` and `dc-backup-q2` (with `dc-depth-q2` `#2`). *Fails if* the team-page path lacks backup tiles. *Red:* as N1.
- **N10 `dp/DefinitionPopover.test.jsx` — normal weight under a bold trigger**: render inside `<div className="font-semibold">`, open (default and `strategy="fixed"`); dialog has class `font-normal`; its first child keeps `font-semibold`. *Fails if* the panel inherits the trigger's weight. *Red:* remove `font-normal` from one branch (each branch red separately).
- **N11 `depthChartStats.test.js` — games**: entry `{ usage: { tgtShare: 0.2, fpShare: 0.2 }, totals: { rec_tgt: 33 }, gp: 6, basisGp: { tgtShare: 5 } }` → `named[0].games === 6` for `tgtShare` and `fpShare` (not 5); `gp` missing → `null`. *Fails if* games reads `basisGp` or invents a value. *Red:* read `basisGp[metric]`.
- **N12 `UsageSplit.test.jsx` — "· N g"**: rows with `gp: 6` and `gp: 7`: Targets value `13% · 33 tgt · 6 g`; Fantasy points value `13% · 6 g`; a row without `gp` shows no `g`. *Fails if* games are missing, placed before the count, or FP drops them. *Red:* render games only when `count != null`.

## Docs (same change)

- `docs/ui.md` *Tabs and the Depth chart view* (L301): replace the slot sentence with tiles — starter tile (headshot, name, injury code, position-rank chip in the top-12 / 13–24 / 25+ tier colour, points, `Age` · `Snaps` · `Dyn` columns, QB without Snaps, owner footer); backups as tiles the same width with headshot, `#n`, chip, points and owner (`Free agent` visible), two visible then `+n more` (collapsed on mount); the formation's wide layout (outside columns span both rows, QB and RB side by side under the line); tiles on a raised ground; `Injured:` line → an `Injured` row of dimmed tiles (position and injury code at full contrast, rank/points/owner), absent when empty; usage values add `· N g` (games played in the window; FP: share and games); line ranks stay neutral.
- `docs/ui.md` *Depth chart card* (L405): the subject is ringed as a starter, backup or injured tile.
- `docs/nav/components.md` rows `teams/DepthChart.jsx` (injured tiles via `OffenceFormation`'s `injured` prop; facts include them), `teams/OffenceFormation.jsx` (tiles, three deep + expander, injured row, `injured` prop), `teams/UsageSplit.jsx` (`· N g`), and the `dp/DefinitionPopover.jsx` row if it describes panel styling (normal weight).
- `docs/nav/utils.md` `depthChartStats.js`: `buildUsageSplit` rows carry `games` (`windowStats.gp`).

## Done-definition notes

- `npm test`, `npm run lint`, `npm run build` clean (the >500 kB chunk warning exists at base). Run `popupTypeFloor.test.js` and `depthChartShared.test.js`.
- `CLAUDE.md` unchanged (no module added or renamed).
- Visual check on both surfaces at ≥1180px and 375px; D5's measurements in the hand-back.
- No data-repo work expected; say so in the hand-back.

## What to check in the app (for the sign-off request)

- `/teams/<team with a deep WR room>?view=depth` at full width: starter tiles stand out from the field; each shows name, a coloured rank chip, big points, Age/Snaps/Dyn, owner. Two backup tiles under each starter, `+n more` where deeper; backups show `Free agent` where unrostered.
- QB and RB sit side by side under the line; SWR and the backs start right under the line rank, not below the tallest WR column.
- A team with an IR'd skill player: an `Injured` row of dimmed tiles with the injury code still bright.
- Pop-up → that team's backup WR → Team tab: his backup tile is ringed. Usage values read `13% · 33 tgt · 6 g`.
- Click the `Depth chart` / `Usage` titles: popover text is regular weight.
- Narrow (phone) width: the stacked list stays readable.

## Later slices

- **C** — Environment content overhaul (independent of B; touches `EnvironmentSection.jsx`).
- **D** — Overview Performance with team logos; derive the player's own seasons, not `envAxisSeasons`.

## Plan review

Round 1 (plan-reviewer, light, 2026-12-05) — 1 flag:
- `FLAG [edge-case]` a 3rd-string-or-deeper subject's ringed tile is hidden behind the collapsed "+n more" → **fixed**: D3's `expanded` starts true when the subject is among the hidden entries; N7 extended with a 4th-string subject and a negative case.
- Reviewer could not grep the whole test tree. Session 1 grepped `src/**/*.test.*` for `dc-offchart`, `dc-rank-`, `dc-meta-`, `Injured:`, `% snaps`, `` pts` `` and `dc-owner-`: hits outside `DepthChart.test.jsx` / `PlayerDetailModal.depth.test.jsx` are two Portfolio tests matching an unrelated `pts` string; every in-scope pin is in U1–U6.

Approved by Anton 2026-12-05.

## Amendment 1 (Session 1, 2026-12-05): live-fit corrections

Session 2 measured the as-specified geometry on `/teams/KC?view=depth`. Four parts did not fit:
- The rank/points line overflows the name column: about 54–94px is available and "WR54 79.8 pts" needs about 127px.
- The D5 middle columns resolve to 135px, so `dc-slot-TE` overlaps `dc-slot-RT`. D5 itself requires no overlap; this is a Session 1 sizing error.
- The SNAPS and DYN columns touch.
- The D8 `w-32` usage value wraps.

Approved replacements, supersede the matching text in D2/D3/D4/D5/D8:
1. **Starter, backup and injured tiles:** the rank chip + points line moves out of the name column to its own full-width row directly under the headshot/name row, `flex flex-wrap items-baseline gap-x-2`. The test ids and text are unchanged.
2. **`.dc-formation` wide layout:** the two middle columns become `minmax(188px, max-content)`. 188 = (384 OL block − 8 gap) / 2. Areas, gaps and `align-items` are unchanged.
3. **`dc-meta-<id>` stats row:** `flex justify-between gap-2` replaces `grid grid-cols-N`. QB still renders no Snaps column.
4. **Usage value span (D8):** `min-w-32 whitespace-nowrap` replaces `w-32`.

Tests: if any test pins a superseded class string, change it to assert the behaviour instead (column count, presence or absence of `dc-snaps-`, text). Do not delete the assertion. Re-run the 1180/1440 measurements with all four applied, including the injured row, and report:
- `dc-formation` w×h
- whether any slots overlap (must be none)
- whether there is page scroll at 1180 and at 375

Session 2 trialled all four as temporary DOM edits before this amendment: no overlap, no spill, 9.8px minimum stats gap, no page scroll.

## Verification

Implementation: `98eab6a` (Session 2, sonnet), diff `0152134..98eab6a`, 16 files. Amendment 1 (`0152134`) approved by Session 1 mid-implementation, after Session 2 measured that the as-specified geometry did not fit live (points spill, TE×RT slot overlap, stats crowding, usage wrap).

Review: implementation-reviewer, depth light, 1 round, 0 flags. No fix pass needed.
- Deviations, accepted: `mt-1` on the rank/points row; InjuryCode keeps `ml-1`; CSS comment on 188px; N7/N8 fixtures add `playerRows` entries (pop-up renders no tabs without them); U6 red step substituted (lines forced to `careerStats[2025]`, fails WR1≠WR2 — same wrong-basis defect).
- Open (for Anton's judgement, not changed): at 1180px the team-page field still scrolls 45px inside its card (base 61px), so RWR is partly cut until scrolled; 120px outer tiles clip longer names (full name on hover). Line of scrimmage at `top-[24px]` still crosses the OL photos.

Checks re-run by Session 1 at `98eab6a`: `npm test` 4022/4022 · `npm run lint` 0 problems · build clean except the >500 kB chunk warning present at base (Session 2). PROVISIONAL inventory unchanged. No cross-repo entry, no backlog lines.

Signed off by Anton 2026-12-05
