# Data flow: from `.sav` to HTML

> **Spoiler warning:** covers the whole game.

## 1. Load, tabs and controls (UML sequence diagram)

What happens when a user drops a save on the page (or picks one), then changes tab, layout or the spoiler scope. Every redraw starts from the bytes already in memory; the file is read again only on Refresh (or the opt-in 30-second auto-refresh), which browsers with file handles (Chromium-based) offer.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant DZ as Drop zone<br/>(drop-zone, save-input)
    participant Ctl as Tabs and controls<br/>(hash links, layout radios,<br/>spoiler-scope radios)
    participant Main as app/main.ts
    participant File as File API<br/>(browser)
    participant Core as core/save.ts<br/>core/spoiler-gate.ts
    participant Tabs as app/tabs.ts
    participant Feature as features/(tab)<br/>report.ts + view.ts
    participant Page as save-summary,<br/>results

    User->>DZ: drop file / choose file
    alt browser with file handles (canReread)
        DZ->>Main: "click" → pickSave() (the browser's picker) or "drop" → droppedSave(): {file, reread}
    else
        DZ->>Main: "change" or "drop" event: {file, reread: null}
    end
    Main->>Main: loadSave(source, {focus: true})
    Main->>File: file.arrayBuffer()
    File-->>Main: ArrayBuffer (in memory only)
    Main->>Core: requireSlotSave(new Uint8Array(buffer))
    alt wrong size, no "RESD" magic, or version ≠ 7
        Core-->>Main: throw SaveFormatError
        Main->>Page: showError(readErrorMessage(error)), what was shown stays
    else valid slot save
        Core-->>Main: the same bytes, as SlotSave
        Main->>Core: chapterLabel(save)
        Main->>Main: loaded = {save, file: describeFile(file, dateFormat), chapter, lastModified, reread}
        Main->>Main: render({focus})
        Main->>Page: saveSummary(file, chapter) → save-summary
        Main->>Tabs: shown = shownTabs(save, scope) (Outfits: dressesShown)
        Main->>Tabs: tab = tabFromHash(location.hash, shown)
        Main->>Page: a hidden or unknown route → history.replaceState(#/tab)
        Main->>Page: tab-list holds only the shown tabs' links (tabLink), current one marked
        Main->>Tabs: renderTab(tab, save, settings)
        Tabs->>Core: gate = spoilerGate(currentChapter(save), settings.spoilerScope, isGameCleared(...))
        alt no main-game chapter (INTERmission)
            Tabs-->>Main: the same notice for every tab, under every scope
        else
            Tabs->>Feature: TAB_ROUTES[tab].content: build…Report(save, gate) then renderReport(report)
            Feature->>Core: isShown(gate, {chapter, seen, requiresClear}) per item
        end
        Feature-->>Tabs: Node[] (detached)
        Tabs-->>Main: Node[]
        Main->>Page: results.replaceChildren(nodes), focus()
    end

    User->>Ctl: click a tab (or a Play Log link to #/outfits or #/choices)
    Ctl->>Main: "hashchange" → render() (summary, offered tabs, content)
    Main->>Tabs: renderTab(tab, loaded?.save ?? null, settings)
    Note over Tabs: no save yet: the tab's empty state,<br/>or the Choices full map under "Everything"<br/>(the Outfits tab is offered only under "Everything")

    User->>Main: Refresh, or the auto-refresh timer (every 30 s once switched on)
    Main->>File: reread() → the file as it is on disk now
    alt timer, and lastModified unchanged
        Main->>Main: nothing (a redraw would close open rows)
    else
        Main->>Main: loadSave({file, reread}, {focus: false}), as above
    end
    Note over Main: Refresh shows the daisyUI spinner while it reads (at least 0.5 s),<br/>then a check for 1.5 s once the save is shown; the timer shows only the check,<br/>and only when it brought in a new save. refresh-status announces both.

    User->>Ctl: pick Mosaic or Timeline
    Ctl->>Main: "change" → render() (layouts cross-fade where View Transitions exist)

    User->>Ctl: pick What I've seen / What I missed / Everything
    Ctl->>Main: "change" → storePreference(localStorage, "spoilerScope", scope), render()
    Note over Main,Feature: every tab redraws under the new gate,<br/>and on the next visit main.ts checks the stored scope ("seen" if none)
```

The bytes live only in `loaded`, in memory. The CSP (`connect-src 'none'`) means they can't be sent anywhere.

## 2. The spoiler gate (UML activity diagram)

`core/spoiler-gate.ts`, shared by every tab. `app/tabs.ts` builds the gate once per render; each report asks it about each item, with the item's first chapter, whether the feature counts it as seen, and whether only a cleared game can have it.

```mermaid
flowchart TB
    build(["spoilerGate(currentChapter(save) or null, scope, isGameCleared)<br/>→ {scope, lastChapter, cleared}"]) --> item(["isShown(gate, {chapter, seen, requiresClear})"])
    item --> all{"scope = 'all'?"}
    all -- yes --> shown(["true: shown<br/>(marked as missed when not seen)"])
    all -- no --> cap{"chapter is a number<br/>and ≤ lastChapter?<br/>(null cap counts as 0;<br/>'intermission', 'unknown': never)"}
    cap -- no --> hidden(["false: hidden"])
    cap -- yes --> clear{"requiresClear<br/>and not cleared?"}
    clear -- yes --> hidden
    clear -- no --> s2{"seen?"}
    s2 -- yes --> shown
    s2 -- no --> scope{"scope = 'missed'?"}
    scope -- yes --> shown
    scope -- no --> hidden
```

What each feature counts as seen, and what else it gates:

| Tab | Seen | Item chapter | Also gated |
|---|---|---|---|
| Choices | a choice whose scene was played; an odd job or challenge once finished | its chapter | the night visit and its planner keep the chapter cap too, even after the ending; under "seen" an outcome decided off screen lists only the played answer and no explainer; an explainer waits for its `consequence` (`consequenceShown`); under "missed" the Chapter 9 route uses neutral `inChapter` wording while Chapter 9 is played and unset |
| Play Log | a done item (an enemy once its intel is collected) | its first chapter (`data/*.ts`, `ENEMY_SKILLS`: the first learnable chapter); odd jobs and hard chapters their own; Hard-only items `requiresClear` | each shown row keeps the game's `done/total`; rows show from their `ROW_GATES` chapter (Battle Intel, Odd Jobs, Music Discs 3, Colosseum 9, Enemy Skills 13, Shinra simulator 16, dresses 9, Chapter 14 14; Hard needs a clear; under "seen" a dress row needs a dress); area chips by `AREA_CHAPTERS`; the links to Outfits and Choices show only with a shown item |
| Outfits | an owned dress | Chapter 9 (`DRESS_CHAPTER`) for every dress | a card shows from Chapter 9, under "seen" only once that character owns a dress (then no "decided by", no undecided or unowned "This run"); "N of 9" (the game's) only with all three cards; the tip needs a cleared save and never shows under "seen"; the tab itself shows only where a card does (or under "all") |

## 3. Play Log: save to report (UML activity diagram)

Inside `buildPlayLogReport`. Every step is a pure function of the `SlotSave` (already checked by `requireSlotSave` in `main.ts`), the gate and the frozen catalogues.

```mermaid
flowchart TB
    start(["save: SlotSave with a main-game chapter<br/>(app/tabs.ts shows a notice instead for none)"]) --> fork{{"for each of the 15 rows"}}
    fork --> flags["story-flag rows (flagRow)<br/>battle reports, Colosseum, simulator,<br/>odd jobs, weapons, 3 × dresses,<br/>Chapter 14, hard chapters<br/>done = isSet(item.flag), isSet = storyFlags(save)<br/>dress flags: seenDressFlag(column, slot)"]
    fork --> inv["inventory rows (heldItems)<br/>manuscripts, music discs<br/>counts = inventoryCounts(save), read once for both<br/>done = count > 0"]
    fork --> enemies["enemy rows (enemyBookRow)<br/>intel collected (bit 0x01), assessed (bit 0x02)<br/>record = enemyRecord(save, index)<br/>+ battleLog(record), sorted by Intel number<br/>areas = shownAreas(gate, ENEMY_AREAS[n]) (null: none listed)"]
    fork --> skills["enemy skills (enemySkillsRow)<br/>done = learnedSkillIds(save).has(id)<br/>+ prerequisite = shownText(gate, ENEMY_SKILL_PREREQUISITE)"]
    flags --> hint["withHint: add a cross-checked hint<br/>from ITEM_HINTS by item name,<br/>as far as the gate shows it (shownText)"]
    inv --> hint
    hint --> row["playLogRow(heading, gate, items)<br/>done/total/complete over every item;<br/>manuscripts replace done with the summed count<br/>items = shownItems(gate, items, {chapter, seen: done, requiresClear})<br/>related tab only with a shown item"]
    enemies --> row
    skills --> row
    row --> keep{"rowShown(gate, row):<br/>isShown(gate, ROW_GATES[id] chapter,<br/>requiresClear, seen = not seenOnceDone or done > 0)"}
    keep --> done(["{rows: PlayLogRow[7..15]}"])
```

### How the core reads a save

```
storyFlags(save)(n)     = (save[0x42780 + (n >> 3)] >> (n & 7)) & 1
seenDressFlag(col, slot) = 150 + 3 × slot + col   (Cloud 0, Tifa 1, Aerith 2)
uint32At(bytes, offset) = little-endian uint32 at bytes.byteOffset + offset
currentChapter(save)    = the chapter n whose flag 800 + n − 1 is set,
                          else byte 0x28 + 1 when that is 1..18, else null
chapterLabel(save)      = "INTERmission" (isIntermissionSave), "Chapter n", or null
```

Example: Battle Intel Report 1 is flag 8101. It is byte `0x42780 + 1012 = 0x42b74`, bit `5`. `bytes` may be a view into a larger buffer (a test covers an unaligned `byteOffset`), so every multi-byte read goes through `uint32At`.

## 4. Choices: save to report (UML activity diagram)

Inside `reportFromFlags` (called by `buildChoiceReport` with `storyFlags(save)`, the gate and `currentChapter(save)`, and by `buildFullMap` with no flag set, the "all" gate and no chapter). Every step is a pure function of the flags and the gate.

```mermaid
flowchart TB
    start(["isSet, gate, current, fromSave"]) --> prog["gameCleared = isGameCleared (bit 1010)"]
    prog --> expl["visitorExplanation(isSet, {fromSave, gameCleared})<br/>(once per report, see section 5)"]
    expl --> each["for each chapter in CHAPTERS<br/>seen = gameCleared or chapter ≤ current<br/>(the view marks a chapter not seen 'Not reached')"]
    each --> entries["for each entry: gatedEntry(entry, chapter, {isSet, gate})"]
    entries --> kind{"entry.kind"}
    kind -- choice --> scene{"scenePlayed:<br/>any reachedWhen bit (default: any answer bit)<br/>and every requires bit set?"}
    scene -- no --> unseen["seen = false"]
    scene -- yes --> chosen["chosenAnswers: answers whose bits are set;<br/>fallback bits only if none are"]
    chosen --> twice{"single-answer and<br/>two answers marked?"}
    twice -- yes --> unseen
    twice -- no --> seenChoice["every answer listed, the player's marked<br/>seen = true"]
    kind -- task --> offered{"any offeredWhen or doneWhen bit?"}
    offered -- no --> unseen
    offered -- yes --> status["status: done (doneWhen) / missed (missedWhen) / open<br/>seen = (status is done)"]
    seenChoice --> vis
    status --> vis
    unseen --> vis{"isShown(gate, {chapter, seen})"}
    vis -- no --> dropE(["entry left out (null)"])
    vis -- yes --> shown["the evaluated entry, or unplayedEntry:<br/>every answer, none marked (task status notReached;<br/>inChapter wording under 'missed' in its own chapter)"]
    shown --> offscreen["withSeenAnswers: under 'seen', an off-screen<br/>outcome (no onScreenOptions) keeps only the chosen answers"]
    offscreen --> attach{"entry.explain and explainShown?<br/>(not off screen under 'seen';<br/>consequenceShown for its consequence)"}
    attach -- yes --> withExpl["add the report's explanation"]
    attach -- no --> group
    withExpl --> group["groupByCategory: catalogue order,<br/>empty categories dropped"]
    group --> empty{"chapter has any category?"}
    empty -- no --> dropCh(["chapter dropped<br/>(always, for a chapter the gate hides)"])
    empty -- yes --> keep(["ChapterReport"])
```

What the rules guarantee:

- Under "seen" and "missed", no chapter after the current one appears, even after the ending, and with no exception: a cleared game replaying an earlier chapter shows the night visit and its planner only under "all".
- Under "seen", only played scenes and finished odd jobs show. An odd job that was offered but not finished shows only under "missed" (with "Not finished" or "Missed").
- No totals, counts of what's left or placeholders: an empty category or chapter is dropped, not shown empty.
- A shown choice lists every answer, with the player's marked, except under "seen" for an outcome decided off screen, which lists only the played answer; an entry the save doesn't have is never marked.
- Text about what an entry decides later (the night visit's prediction, rule list and planner) shows only once that consequence is reached: under "seen" once played or once its chapter is behind, under "missed" from its chapter and once a visitor flag is set, under "all" always.

## 5. Choices: Chapter 14, the visitor rule and the replay planner (UML activity diagram)

`visitorExplanation` in `features/choices/report.ts`, with `matchingRule` and `planAll` from `features/choices/planner.ts`. The five rules are data in `CHAPTER_14_VISITOR.rules`, checked in order; the first that matches decides.

```mermaid
flowchart TB
    start(["isSet, fromSave, gameCleared"]) --> fromSave{"fromSave?"}
    fromSave -- "no (full map)" --> rulesOnly(["{rules, yours: null, chapterSelect: false, plans: null}"])
    fromSave -- yes --> counts["chapter14Visitor(isSet)<br/>tifa = Chapter 3 jobs cleared (bits 7019–7024)<br/>aerith = Chapter 8 jobs cleared (7203, 7208, … 7228)<br/>first = 'aerith' (5925) / 'tifa' (5926) / null<br/>route = 6241 Aerith / 6242 Barret / 6243 Tifa, or null"]
    counts --> r1{"tifa < 3 and aerith < 3?"}
    r1 -- yes --> barret["rule 0 → Barret"]
    r1 -- no --> r2{"tifa = aerith and first = aerith?"}
    r2 -- yes --> aerithTie["rule 1 → Aerith"]
    r2 -- no --> r3{"tifa = aerith and first = tifa?"}
    r3 -- yes --> tifaTie["rule 2 → Tifa"]
    r3 -- no --> r4{"tifa < aerith?"}
    r4 -- yes --> aerithMore["rule 3 → Aerith"]
    r4 -- no --> tifaElse["rule 4 → Tifa"]
    barret --> cleared
    aerithTie --> cleared
    tifaTie --> cleared
    aerithMore --> cleared
    tifaElse --> cleared{"gameCleared?<br/>(Chapter Select open)"}
    cleared -- no --> noPlans(["{rules, yours, chapterSelect: false, plans: null}"])
    cleared -- yes --> planAll["planAll({tifa, aerith, first})<br/>visitor now first, then the other two"]
    planAll --> planFor["planFor(target, current)"]
    planFor --> sets["for each replay set, fewest chapters first:<br/>[], [3], [8], [10], [3,8], [3,10], [8,10], [3,8,10]"]
    sets --> states["statesAfter(current, replay):<br/>a replayed chapter's count (or first) can take any value"]
    states --> least["leastEffort: states that give the target,<br/>fewest odd jobs to clear first"]
    least --> fewest["keep every set of the smallest size that works"]
    fewest --> already{"smallest size 0?"}
    already -- yes --> none(["{visitor, already: true, options: []}"])
    already -- no --> steps["stepsFor(replay, target, state):<br/>Chapter 8 range first (countRange),<br/>then the Chapter 3 range that works across all of it,<br/>Chapter 10: who to check on first"]
    steps --> opts(["{visitor, already: false, options: Step[][]}"])
```

`countRange` widens a count up and down from the easiest state while every value of the other count still gives the target, so the view can say "at most 2" or "at least 3" instead of one exact number. The view shows only the plans with `already: false`, under "Plan a different visitor".

## 6. Outfits: save to report (UML activity diagram)

Inside `buildDressReport`: the nine permanent dress flags, the choice flags that decide what the current playthrough will give, and the gate.

```mermaid
flowchart TB
    start(["save: SlotSave → isSet = storyFlags(save)"]) --> each{{"for each character: Cloud (column 0), Tifa (1), Aerith (2)"}}
    each --> owned["owned[slot] = isSet(seenDressFlag(column, slot))<br/>(flag 150 + 3 × slot + column)"]
    each --> has{"choiceFlags?"}
    has -- "no (Cloud)" --> inchapter["upcoming = 'in-chapter'<br/>(decided by Chapter 9 side quests)"]
    has -- "yes (Tifa 7062–7064, Aerith 5824–5826)" --> sel["selectedChoice: the slot of the single set flag,<br/>null when none or several"]
    sel --> out{"slot?"}
    out -- null --> und["upcoming = 'undecided'"]
    out -- "owned" --> own["upcoming = 'owned'"]
    out -- "not owned" --> new["upcoming = 'new'"]
    owned --> shownSlots["shownSlots = shownItems(gate, slots,<br/>{chapter: DRESS_CHAPTER (9), seen: owned})<br/>showsMissing = isShown(gate, {chapter: 9, seen: false})"]
    shownSlots --> rep
    inchapter --> rep
    und --> rep
    own --> rep
    new --> rep["ownedTotal over all three characters"]
    rep --> keep(["{characters: those with isShown(gate, {chapter: 9, seen: ownedCount > 0}) (0..3),<br/>everyCharacter, ownedTotal: 0..9,<br/>tip: isShown(gate, {chapter: 9, seen: false, requiresClear: true})}"])
```

## 7. Reports to HTML (render trees)

Each box is one small function in the feature's `view.ts`; the daisyUI classes it uses are in brackets. No view gets the file name, saved time or chapter: the page shell shows those once, above the tabs (`saveSummary` in `app/tabs.ts`).

### Play Log view

```mermaid
flowchart TB
    rr["renderReport(report) → Node[]"] --> grid["div.playlog-grid<br/>playLogSections(rows)"]
    grid --> plr["rowDropdown(row) × shown rows<br/>[collapse] details"]
    grid --> bls["battleLogSection(battleLogContent(rows))<br/>enemy-intel items; the Skill column only<br/>with the Enemy Skills row; after 'Enemies Assessed'"]
    plr --> rs["rowSummary(row)<br/>rowCount(done, total) · progressBar [progress] · chevron"]
    plr --> det{"rowDetails(row)"}
    plr --> links["rowLinks(row.related) → tabLink<br/>dress rows → #/outfits<br/>Chapter 14 row → #/choices<br/>(only when the row shows an item)"]
    det -- enemy-skills --> esd["enemySkillsDetails<br/>statusList(enemySkillItem) + row.prerequisite"]
    det -- "enemy-intel,<br/>enemies-assessed" --> med["missingEnemiesDetails<br/>missingDetails(missingList(missingEnemy → areaChips))<br/>areaChips: null 'Area not listed in guides', [] nothing"]
    det -- other --> itd["itemsDetails"]
    itd -- "total ≤ 4" --> sl["statusList(shortListItem)<br/>[list] · statusListItem<br/>(none shown: 'Nothing to show for this save.')"]
    itd -- "total > 4" --> md["missingDetails(row, missingItems)<br/>missing shown: 'N missing' + their list<br/>else complete: 'Complete. Nothing missing.'<br/>else the done items shown, or 'Nothing to show for this save.'"]
    bls --> blt["battleLogTable [table]<br/>battleLogRow × shown enemies → tick × 5 or 6"]
```

### Outfits view

```mermaid
flowchart TB
    rr["renderReport(report) → Node[]"] --> none{"any character shown?"}
    none -- no --> es["'Nothing to show for this save.'<br/>(a fallback: the tab shows only with a card)"]
    none -- yes --> sh["summaryHeader(report), only when every character shows<br/>'N of 9 dresses collected'<br/>+ 'All nine dresses obtained.' or the tip (report.tip)"]
    none -- yes --> grid["grid of characterCard × shown characters [card]"]
    grid --> head["cardHeader: name, decidedBy (showsMissing only)"]
    head --> ring["progressRing(owned, 3) [radial-progress]<br/>(CSSOM custom properties, no style attribute)"]
    grid --> rows["dressList: dressRow × shownSlots [list]<br/>hint only while missing; none: 'None obtained.'"]
    grid --> foot["thisRunFooter: upcomingDescription + badge<br/>(showsMissing, or this run gives an owned dress)"]
```

### Choices view

`renderReport` returns the notes and one body in the chosen layout. Each box is one small function in `features/choices/view.ts`.

```mermaid
flowchart TB
    rr["renderReport(report, {layout}) → Node[]"] --> notes["EXTENT_NOTES[report.extent]: withMissedNote · fullMapNote<br/>· inProgressNote (current chapter) · replayNote (game cleared)"]
    rr --> body{"layout"}
    body -- mosaic --> mo["mosaicLayout: cellLegend + grid"]
    mo --> tile["chapterTile × n<br/>[button: number, title, pickLine × choices made,<br/>visitorPill, entryCell × entries]"]
    mo --> panel["chapterPanel × n<br/>[hidden until its tile opens it]"]
    mo -.-> wire["wireMosaic: click opens/closes, arrows/Home/End move,<br/>Escape or close returns to the tile<br/>(order classes and neighbourIndex from mosaic.ts)"]
    panel --> cat["categoryBlock<br/>[list]"]
    cat --> ci["choiceItem → choiceParts(entry, answerList)"]
    cat --> ti["taskItem<br/>[badge]"]
    body -- timeline --> tl["timelineChapter × n<br/>[timeline]"]
    tl --> fold["chapterFold (open details)"]
    fold --> tc["timelineChoice → choiceParts(entry, fork)"]
    fold --> tt["timelineTasks → taskChip × n"]
    ci --> ex["explainNode (night visit only)"]
    tc --> ex
    ex --> yl["yoursLine + routeLine"]
    ex --> pn["plannerNode → planItem × n"]
    ex --> rg["ruleGuide → ruleItem × 5"]
    rr -.-> empty["emptyNote (no chapters to show)"]
```

Both layouts get the same report, so the same spoiler rules and marks; `tests/features/choices/timeline.test.ts` checks that. The mosaic draws one tile per chapter of the report and nothing else (no placeholder tiles), and its key names only the cell kinds those chapters show; `tests/features/choices/mosaic.test.ts` checks that.

The mosaic opens a chapter's panel in the row under its tile with the CSS `order` trick: tiles have order 0, panels order 1, and the tiles after the open tile's row get order 2. The column count changes with the screen width (3 on phones, 4 on tablets, 6 on desktops), so `features/choices/mosaic.ts` gives each tile one order class per width tier (`order-2`, `md:order-2`, `lg:order-2`); no inline style is set. Arrow keys move one tab stop between tiles (`neighbourIndex`, reading the grid's current column count), so Tab goes from a tile straight into its open panel. A chapter or entry the save doesn't have (`seen: false` on a chapter or choice, `status: "notReached"` on a task) gets the "Not reached" badge and sits back; an offered task that isn't finished is marked by its own status badge.

No node gets an inline `style` attribute or an inline event-handler attribute: the CSP (`style-src 'self'`, `script-src 'self'`) would block them. Layout comes from classes in the built `app.css`; rows open and close with native `<details>`, and the mosaic's tiles with listeners added by `addEventListener` in `view.ts`.
