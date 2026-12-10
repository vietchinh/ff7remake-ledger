# Data model

> **Spoiler warning:** covers the whole game.

All values passed between modules are plain objects, typed `readonly` in TypeScript. The catalogues and save layout are frozen; reports are built fresh on every render and never changed afterwards. The only class with behaviour is `SaveFormatError`.

Each class below is an exported TypeScript type with the same name, in the module named in its stereotype (paths are under `src/`). Unions such as `Entry`, `EntryReport`, `Step` and `PlayLogRow` are discriminated on `kind` or `id`.

## Core (UML class diagram)

What every feature shares: the layout, the proven save, the loaded file and the spoiler gate.

```mermaid
classDiagram
    direction TB

    class SaveLayout {
        <<core/save-format.ts · SAVE_LAYOUT>>
        size = 9434752
        magic = "RESD"
        magicOffset = 0x10
        versionOffset = 0x20
        version = 7
        areaOffset = 0x28
        firstIntermissionAreaByte = 20
        storyFlagsOffset = 0x42780
    }

    class ProgressFlags {
        <<core/save-format.ts · PROGRESS_FLAGS>>
        chapterVisitedFirst = 850
        chapterStartedFirst = 800
        gameCleared = 1010
    }

    class SlotSave {
        <<core/save.ts · requireSlotSave()>>
        Uint8Array, branded
        right size, magic and version
    }

    class FlagTest {
        <<core/save.ts · storyFlags(save)>>
        isSet(flag) boolean
    }

    class FileInfo {
        <<app/file-info.ts · describeFile()>>
        name : string
        modifiedText : string
    }

    class SaveFormatError {
        <<core/save.ts · Error>>
        message : string
    }

    class ChapterNumber {
        <<core/save-format.ts>>
        1..18
    }

    class SpoilerScope {
        <<enumeration · core/spoiler-gate.ts>>
        seen
        missed
        all
    }

    class SpoilerGate {
        <<core/spoiler-gate.ts · spoilerGate(currentChapter, scope, cleared)>>
        scope : SpoilerScope
        lastChapter : ChapterNumber or null, null counts as 0
        cleared : boolean, the ending seen
    }

    class GatedItem {
        <<core/spoiler-gate.ts>>
        chapter : ItemChapter
        seen : boolean
        requiresClear? : boolean
    }

    class ItemChapter {
        <<core/spoiler-gate.ts>>
        ChapterNumber
        "intermission"
        "unknown"
    }

    class ChapterText {
        <<core/spoiler-gate.ts · GatedText = string or ChapterText[]>>
        chapter : ChapterNumber
        text : string
        requiresClear? : boolean
    }

    SaveLayout ..> SlotSave : checked by requireSlotSave()
    SlotSave ..> FlagTest : storyFlags()
    ProgressFlags ..> FlagTest : isGameCleared()
    FlagTest ..> SpoilerGate : cleared
    SlotSave ..> ChapterNumber : currentChapter()
    ChapterNumber ..> SpoilerGate : lastChapter
    SpoilerGate --> SpoilerScope
    GatedItem --> ItemChapter
    SpoilerGate ..> GatedItem : isShown(gate, item)
    SpoilerGate ..> ChapterText : shownText(gate, text)
```

`currentChapter(save)` is the one definition of the chapter being played (flag 800 + *n* − 1, else the area byte): the chapter badge and the gate's cap both use it, also after the ending. `app/tabs.ts` builds one `SpoilerGate` per render from it, `isGameCleared` and the reader's `SpoilerScope`; `lastChapter` and `cleared` are ignored under `"all"`. `isShown` is true for a seen item within the cap, for an unseen one within the cap under `"missed"`, and for any item under `"all"`; an item with `requiresClear` (Hard mode, the post-game) also needs `cleared` under `"seen"` and `"missed"`. A shown item that isn't seen is the one the views mark as missed. `"intermission"` and `"unknown"` items show only under `"all"`; a save with no current chapter has cap 0 (and the page shows a notice instead of its tabs). A hint that names a chapter after its item's own ("…, or Chapter 15") is a `GatedText`: chapter parts, of which `shownText` keeps those the gate shows (a part may also need a clear), joined (under `"all"`, the whole hint).

`FileInfo` is built in `app/main.ts`, the only place that formats dates (`describeFile(file, dateFormat)`), so the views stay independent of the clock and locale. The page shell shows it, with `chapterLabel(save)`, once above the tabs.

## Play Log (UML class diagram)

```mermaid
classDiagram
    direction TB

    class PlaylogLayout {
        <<features/playlog/catalogue.ts · PLAYLOG_LAYOUT>>
        inventoryOffset = 0x34dd0
        inventoryCapacity = 0x800
        inventoryEntrySize = 0x18
        learnedSkillsOffset = 0x425f0
        learnedSkillsCapacity = 100
        enemyRecordsOffset = 0x42f94
        enemyRecordSize = 8
    }

    class PlayLogReport {
        <<features/playlog/report.ts · buildPlayLogReport()>>
        rows : PlayLogRow[7..15], those ROW_GATES lets show
    }

    class RowGate {
        <<features/playlog/catalogue.ts · ROW_GATES[row id]>>
        chapter : ChapterNumber
        requiresClear? : boolean
        seenOnceDone? : boolean
    }

    class PlayLogRow {
        <<Row~Id, Item~ · playLogRow()>>
        id : "battle-reports" … "hard-chapters"
        label : string
        done : number, the game's, over every item
        total : number, the game's
        complete : boolean, every item done
        items : Item[], only those the gate shows
        related : "outfits" | "choices" | null
    }

    class Item {
        <<abstract · every item · PlayLogItem for flag and held items>>
        name : string
        done : boolean, also seen for the gate
        chapter : ItemChapter
        requiresClear? : boolean, Hard only
    }

    class FlagItem {
        <<flagRow()>>
        flag : number
        number? : "001".."020"
        note? : string
        mastery? : string | null
        hint : string | undefined
    }

    class HeldItem {
        <<heldItems()>>
        id : number
        count : number
        number? : "001".."031"
        note? : string
        hint : string | undefined
    }

    class EnemyItem {
        <<enemyBookRow()>>
        key : string
        number : number | null
        areas : string[] | null, those the gate shows (null: none listed)
        battleLog : BattleLog
    }

    class EnemySkillItem {
        <<enemySkillsRow()>>
        id : number
        description : string
        howToLearn : string, as far as the gate shows it
    }

    class EnemyRecord {
        <<enemyRecord()>>
        flags : uint32
        defeated : uint32
    }

    class BattleLog {
        <<battleLog(record)>>
        defeated : number
        achieved : BattleLogEntryId[]
    }

    class BattleLogEntryId {
        <<enumeration · BATTLE_LOG_ENTRIES order>>
        assessed
        staggered
        partCrippled
        weaknessExploited
        struckByLimitBreak
        skillLearned
    }

    PlayLogReport "1" *-- "7..15" PlayLogRow
    RowGate ..> PlayLogRow : rowShown()
    PlayLogRow "1" *-- "*" Item
    Item <|-- FlagItem
    Item <|-- HeldItem
    Item <|-- EnemyItem
    Item <|-- EnemySkillItem
    EnemyItem *-- BattleLog
    EnemyRecord ..> BattleLog : battleLog()
    BattleLog ..> BattleLogEntryId
    PlaylogLayout ..> PlayLogReport : read by buildPlayLogReport()
```

Which item type each row holds (`PlayLogRow` is a union of `Row<Id, Item>` types, so the row `id` tells TypeScript the item type):

| Rows | Item type | `done` |
|---|---|---|
| Battle Intel Reports, Colosseum, Combat Simulator, Odd Jobs, Weapon Abilities, 3 × Dresses, Chapter 14 Resolutions, Hard Chapters | `FlagItem` | the item's story flag is set |
| Manuscripts, Music Discs | `HeldItem` | `count > 0`. For Manuscripts the row's `done` is the summed `count`, as the game counts it |
| Enemy Intel Collected, Enemies Assessed | `EnemyItem` | record bit `0x01` / `0x02` |
| Enemy Skills Learned | `EnemySkillItem` | the skill ID is in the learned-skill list |

Each item's `chapter` is where it first appears: a column of `BATTLE_REPORTS`, `COLOSSEUM_COURSES`, `MANUSCRIPTS`, `MUSIC_DISCS`, `WEAPONS`, `ENEMY_BOOK` (`data/*.ts`, sources in a comment per table) and a field of `ENEMY_SKILLS` (the first chapter a first playthrough can learn the skill in); odd jobs and hard chapters use their own chapter, the dress rows `DRESS_CHAPTER` (9) and Chapter 14 Resolutions 14. Hard-only manuscripts, courses and enemies, and Bad Breath, carry `requiresClear`. The gate shows a done item as seen and an undone one as missed. A row is left out of `rows` while the gate hides its `ROW_GATES` entry (Battle Intel, Odd Jobs, Music Discs 3; Colosseum 9; Enemy Skills 13; Shinra simulator 16; dresses 9, under "seen" only once one is owned; Chapter 14 14; Hard only on a cleared save); a row that shows keeps the game's `done/total`, even with no item shown. `related` names the tab that covers the row (dress rows, Chapter 14) only when the row shows an item. An enemy's `areas` keep only the areas whose `AREA_CHAPTERS` chapter the gate shows.

### Example (UML object diagram)

The report for the real save behind `tests/fixtures/real-save.json` (Chapter 10), with the values the in-game Play Log showed for it on 2026-12-08. Only a few of the 15 rows are drawn.

```mermaid
classDiagram
    direction LR
    class report["report : PlayLogReport"] {
        rows = 15 under "all"
    }
    class reports["battle-reports : PlayLogRow"] {
        done = 19
        total = 20
    }
    class intel["enemy-intel : PlayLogRow"] {
        done = 111
        total = 115
    }
    class skills["enemy-skills : PlayLogRow"] {
        done = 3
        total = 4
    }
    class manuscripts["manuscripts : PlayLogRow"] {
        done = 13
        total = 56
    }
    class hard["hard-chapters : PlayLogRow"] {
        done = 1
        total = 18
    }
    report *-- reports
    report *-- intel
    report *-- skills
    report *-- manuscripts
    report *-- hard
```

All 15 in order: 19/20, 11/11, 6/15, 26/26, 111/115, 92/115, 3/4, 13/56, 31/31, 24/24, 3/3, 3/3, 3/3, 1/3, 1/18 (`tests/features/playlog/real-save.test.ts`, under the "all" gate; the page shell shows the save as Chapter 10). Under every scope these counts stay the same; only `items` (and which rows are present) change.

## Outfits (UML class diagram)

Fixed-length "one per dress slot" arrays are typed `PerSlot<T>` (a three-element tuple) and slot indices `DressSlot` (`0 | 1 | 2`).

```mermaid
classDiagram
    direction TB

    class Character {
        <<features/dresses/catalogue.ts · CHARACTERS[]>>
        name : string
        column : 0 | 1 | 2
        decidedBy : string
        choiceFlags? : number[3]
        choiceLabels? : string[3]
        dresses : Dress[3]
    }

    class Dress {
        label : "Dress 1" | "Dress 2" | "Dress 3"
        look : string
        hint : string
    }

    class CharacterReport {
        <<features/dresses/report.ts>>
        ...all Character fields
        owned : boolean[3]
        ownedCount : 0..3
        shownSlots : DressSlot[], the dresses the gate shows
        upcomingSlot : 0 | 1 | 2 | null
        upcoming : Upcoming
        showsMissing : boolean, the gate adds what is missing
    }

    class DressReport {
        <<features/dresses/report.ts · buildDressReport(save, gate)>>
        characters : CharacterReport[0..3], those the gate shows (from Chapter 9; under "seen" once one is owned)
        everyCharacter : boolean, the "N of 9" heading shows
        ownedTotal : 0..9, over all three
        tip : boolean, a cleared save and not "seen"
    }

    class Upcoming {
        <<enumeration>>
        new
        owned
        undecided
        in-chapter
    }

    Character "1" *-- "3" Dress
    CharacterReport --|> Character : spreads
    DressReport "1" *-- "0..3" CharacterReport
    CharacterReport ..> Upcoming
```

### Example (UML object diagram)

The report produced from the author's save on 2026-12-04 (Chapter 9, 6 of 9 dresses), under the "all" gate (`everyCharacter = true`, `tip = true`, every `shownSlots = [0, 1, 2]` and `showsMissing = true`):

```mermaid
classDiagram
    direction LR
    class report["report : DressReport"] {
        ownedTotal = 6
    }
    class cloud["cloud : CharacterReport"] {
        owned = [false, true, true]
        ownedCount = 2
        upcoming = "in-chapter"
    }
    class tifa["tifa : CharacterReport"] {
        owned = [true, false, true]
        ownedCount = 2
        upcomingSlot = 2
        upcoming = "owned"
    }
    class aerith["aerith : CharacterReport"] {
        owned = [false, true, true]
        ownedCount = 2
        upcomingSlot = 1
        upcoming = "owned"
    }
    report *-- cloud
    report *-- tifa
    report *-- aerith
```

The dresses still missing in that save are the `false` slots: Cloud Dress 1, Tifa Dress 2 and Aerith Dress 1. Under "seen" the same save (Chapter 9) shows all three characters with `shownSlots` of their owned dresses only (Cloud `[1, 2]`, Tifa `[0, 2]`, Aerith `[1, 2]`); under "seen" or "missed" in Chapter 3 only Tifa is in `characters`.

## Choices

### Catalogue (UML class diagram)

What `features/choices/catalogue.ts` holds (the progress flags are `PROGRESS_FLAGS` in core, above). Entries carry only bit numbers and our own wording.

```mermaid
classDiagram
    direction TB

    class Category {
        <<CATEGORIES[]>>
        id : story · sideQuests · minigames · relationships
        label : string
    }

    class Chapter {
        <<CHAPTERS[]>>
        number : ChapterNumber
        title : string
        entries : Entry[]
    }

    class Entry {
        <<abstract>>
        kind : "choice" · "task"
        id : string
        category : Category.id
        title : string
        note? : string
    }

    class ChoiceEntry {
        kind = "choice"
        shortTitle : string
        answers : Answer[]
        reachedWhen? : number[]
        requires? : number[]
        multiple? : boolean
        explain? : "chapter14Visitor"
        onScreenOptions? : boolean, default false
        consequence? : Consequence
        inChapter? : note + answer labels
    }

    class Consequence {
        chapter : ChapterNumber
        flags? : number[]
    }

    class Answer {
        label : string
        flags : number[]
        fallbackFlags? : number[]
        fallbackNote? : string
    }

    class TaskEntry {
        kind = "task"
        offeredWhen : number[]
        doneWhen : number[]
        missedWhen : number[]
    }

    class VisitorRuleSet {
        <<CHAPTER_14_VISITOR>>
        tifaJobs : number[6]
        aerithJobs : number[6]
        checkedFirst : aerith, tifa bits
        routeRecord : RouteRecord[3]
        rules : VisitorRule[5]
    }

    class VisitorRule {
        visitor : "Tifa" · "Aerith" · "Barret"
        text : string
        test(counts) boolean
    }

    class RouteRecord {
        visitor : string
        flag : number
    }

    Chapter "1" *-- "*" Entry
    Entry <|-- ChoiceEntry
    Entry <|-- TaskEntry
    ChoiceEntry "1" *-- "2..*" Answer
    Entry ..> Category : category
    VisitorRuleSet "1" *-- "5" VisitorRule
    VisitorRuleSet "1" *-- "3" RouteRecord
    ChoiceEntry ..> VisitorRuleSet : explain
    ChoiceEntry *-- Consequence
```

`onScreenOptions` marks a real dialogue menu (the bomb timer, Tifa's question): under "seen" its answers not taken still show, because the player read them; any other outcome lists only the played answer. `consequence` says where what an entry decides plays out: its explainer waits for it (`consequenceShown`). `inChapter` is the wording "missed" uses for the entry while its own chapter is the current one and the entry isn't played.

`VisitorRule.test` receives `{tifa, aerith, aerithFirst, tifaFirst}`; `matchingRule` builds that from a `State` (below).

### Report (UML class diagram)

What `buildChoiceReport(save, gate)` / `buildFullMap()` return and `renderReport` reads.

```mermaid
classDiagram
    direction TB

    class ChoiceReport {
        <<features/choices/report.ts · buildChoiceReport() / buildFullMap()>>
        fromSave : boolean
        extent : "seen" · "withMissed" · "everything"
        gameCleared : boolean
        inProgressChapter : ChapterNumber or null
        chapters : ChapterReport[]
    }

    class ChapterReport {
        number : ChapterNumber
        title : string
        seen : boolean, played in some playthrough
        categories : CategoryGroup[]
    }

    class CategoryGroup {
        id : Category.id
        label : string
        entries : EntryReport[]
    }

    class EntryReport {
        <<abstract>>
        kind, id, category, title
        note? : string
        seen : boolean
    }

    class ChoiceEntryReport {
        shortTitle : string
        multiple : boolean
        answers : MarkedAnswer[]
        explain? : Explanation
    }

    class MarkedAnswer {
        label : string
        chosen : boolean
    }

    class TaskEntryReport {
        status : done · missed · open · notReached
    }

    class Explanation {
        <<visitorExplanation()>>
        rules : RuleText[5]
        yours : YourVisitor or null
        chapterSelect : boolean
        plans : Plan[3] or null
    }

    class RuleText {
        visitor : string
        text : string
    }

    class State {
        <<features/choices/planner.ts · VisitorState>>
        tifa : 0..6
        aerith : 0..6
        first : "aerith" · "tifa" · null
    }

    class YourVisitor {
        <<chapter14Visitor()>>
        rule : 0..4
        visitor : string
        route : string or null
    }

    class Plan {
        <<planFor() / planAll()>>
        visitor : string
        already : boolean
        options : Step[][]
    }

    class Step {
        chapter : 3 · 8 · 10
        kind : "jobs" · "checkFirst"
        who : "Tifa" · "Aerith"
        min? : 0..6
        max? : 0..6
    }

    ChoiceReport "1" *-- "*" ChapterReport
    ChapterReport "1" *-- "*" CategoryGroup
    CategoryGroup "1" *-- "1..*" EntryReport
    EntryReport <|-- ChoiceEntryReport
    EntryReport <|-- TaskEntryReport
    ChoiceEntryReport "1" *-- "*" MarkedAnswer
    ChoiceEntryReport --> Explanation
    Explanation *-- RuleText
    Explanation --> YourVisitor
    Explanation *-- Plan
    YourVisitor --|> State : spreads
    Plan "1" *-- "*" Step
```

Notes:

- An entry's `seen` is the feature's half of the gate: a choice whose scene was played, or a task with `status: "done"`. The gate decides the rest: under "seen" only seen entries of chapters up to the current one; under "missed" also the unseen ones of those chapters; under "all" every entry. An entry the save doesn't have lists every answer with `chosen: false`; such a task gets `status: "notReached"`. An offered task that isn't finished keeps `status: "open"` or `"missed"` with `seen: false`.
- A chapter's `seen` is `gameCleared` or `number ≤` the current chapter; only "all" (or the full map) can list a chapter with `seen: false`.
- `extent` tells the view which note to show; the view never sees the scope.
- The entry with `explain` (the night visit) is gated like any other: under "seen" and "missed" it needs the current chapter to be 14 or later, also after the ending; during a Chapter Select replay of an earlier chapter only "all" shows it and its planner. Its `explain` is attached only where `explainShown` allows it: never under "seen" (an outcome decided off screen), and under "missed" only once a visitor flag (6244–6246) is set.
- Every entry with `explain` in one report shares the same `Explanation` value, computed once per report.
- `Step.min` / `max` are set for `kind: "jobs"` only. `who` is whose odd jobs to clear, or whom to check on first.

### Example (UML object diagram)

The report for a synthetic save used in `tests/features/choices/timeline.test.ts`, under "all": the game finished, Chapter 10 being replayed, all six Chapter 3 odd jobs cleared, two Chapter 8 odd jobs cleared, Tifa checked on first, the route record still on Aerith. Under "seen" the same save gives chapters `[3, 8, 10]`, and under "missed" `[1, 3, 7, 8, 9, 10]`: no night visit (Chapter 14 is after the current chapter).

```mermaid
classDiagram
    direction LR
    class report["report : ChoiceReport"] {
        fromSave = true
        extent = "everything"
        gameCleared = true
        inProgressChapter = 10
        chapters = [1, 3, 7, 8, 9, 10, 14]
    }
    class night["night : ChoiceEntryReport (ch14-night-visit)"] {
        multiple = true
        answers = Tifa, Aerith ✓, Barret
        seen = true
    }
    class explain["explain : Explanation"] {
        chapterSelect = true
    }
    class yours["yours : YourVisitor"] {
        tifa = 6
        aerith = 2
        first = "tifa"
        rule = 4
        visitor = "Tifa"
        route = "Aerith"
    }
    class tifaPlan["Plan Tifa"] {
        already = true
        options = []
    }
    class aerithPlan["Plan Aerith"] {
        already = false
        option 1 = Ch3 jobs 0..2, Ch8 jobs 3..6
        option 2 = Ch8 jobs 6..6, Ch10 check Aerith
    }
    class barretPlan["Plan Barret"] {
        already = false
        option 1 = Ch3 jobs 0..2
    }
    report *-- night
    night --> explain
    explain --> yours
    explain *-- tifaPlan
    explain *-- aerithPlan
    explain *-- barretPlan
```

The view turns the Barret plan into "Barret: Replay Chapter 3 and clear at most 2 of Tifa's odd jobs, then play Chapter 14."
