# Data model

> **Spoiler warning:** the examples name outfits, the Chapter 14 visitors and how each is reached.

All values passed between modules are plain objects, typed `readonly` in TypeScript. The catalogues and save layout are frozen; reports are built fresh on every render and never changed afterwards. The only class with behaviour is `SaveFormatError`.

Each class below is an exported TypeScript type with the same name, in the module named in its stereotype (paths are under `src/`). Unions such as `Entry`, `EntryReport`, `Step` and `PlayLogRow` are discriminated on `kind` or `id`.

## Core (UML class diagram)

What every feature shares: the layout, the proven save and the loaded file.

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
        (flag: number) boolean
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

    SaveLayout ..> SlotSave : checked by requireSlotSave()
    SlotSave ..> FlagTest : storyFlags()
    ProgressFlags ..> FlagTest : startedChapter(), isGameCleared()
```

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
        story : "main" | "intermission"
        rows : PlayLogRow[0 or 15]
    }

    class PlayLogRow {
        <<Row~Id, Item~ · playLogRow()>>
        id : "battle-reports" … "hard-chapters"
        label : string
        done : number
        total : number
        items : Item[]
    }

    class Item {
        <<abstract · every item · PlayLogItem for flag and held items>>
        name : string
        done : boolean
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
        areas : string[]
        battleLog : BattleLog
    }

    class EnemySkillItem {
        <<enemySkillsRow()>>
        id : number
        description : string
        howToLearn : string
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

    PlayLogReport "1" *-- "0..15" PlayLogRow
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

### Example (UML object diagram)

The report for the real save behind `tests/fixtures/real-save.json` (Chapter 10), with the values the in-game Play Log showed for it on 2026-12-08. Only a few of the 15 rows are drawn.

```mermaid
classDiagram
    direction LR
    class report["report : PlayLogReport"] {
        story = "main"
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

All 15 in order: 19/20, 11/11, 6/15, 26/26, 111/115, 92/115, 3/4, 13/56, 31/31, 24/24, 3/3, 3/3, 3/3, 1/3, 1/18 (`tests/features/playlog/real-save.test.ts`; the page shell shows the save as Chapter 10).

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
        upcomingSlot : 0 | 1 | 2 | null
        upcoming : Upcoming
    }

    class DressReport {
        <<features/dresses/report.ts · buildDressReport()>>
        characters : CharacterReport[3]
        ownedTotal : 0..9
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
    DressReport "1" *-- "3" CharacterReport
    CharacterReport ..> Upcoming
```

### Example (UML object diagram)

The report produced from the author's save on 2026-12-04 (Chapter 9, 6 of 9 dresses):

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

The dresses still missing in that save are the `false` slots: Cloud Dress 1, Tifa Dress 2 and Aerith Dress 1.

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
        number : 1..18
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
        answers : Answer[]
        reachedWhen? : number[]
        requires? : number[]
        multiple? : boolean
        explain? : "chapter14Visitor"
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
```

`VisitorRule.test` receives `{tifa, aerith, aerithFirst, tifaFirst}`; `matchingRule` builds that from a `State` (below).

### Report (UML class diagram)

What `buildChoiceReport` / `buildFullMap` return and `renderReport` reads.

```mermaid
classDiagram
    direction TB

    class ChoiceReport {
        <<features/choices/report.ts · buildChoiceReport() / buildFullMap()>>
        fromSave : boolean
        showAll : boolean
        gameCleared : boolean
        inProgressChapter : number or null
        chapters : ChapterReport[]
    }

    class ChapterReport {
        number : number
        title : string
        reached : boolean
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
        reached : boolean
    }

    class ChoiceEntryReport {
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

    class Progress {
        <<progress()>>
        gameCleared : boolean
        reached : number[]
        current : number or null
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
    ChoiceReport ..> Progress : built from
```

Notes:

- `reached: false` only appears with the "chapters ahead" switch on (or the full map). Such an entry lists every answer with `chosen: false`; a task gets `status: "notReached"`.
- Every entry with `explain` in one report shares the same `Explanation` value, computed once per report.
- `Step.min` / `max` are set for `kind: "jobs"` only. `who` is whose odd jobs to clear, or whom to check on first.

### Example (UML object diagram)

The report for a synthetic save used in `tests/features/choices/timeline.test.ts`: the game finished, Chapter 10 being replayed, all six Chapter 3 odd jobs cleared, two Chapter 8 odd jobs cleared, Tifa checked on first, the route record still on Aerith.

```mermaid
classDiagram
    direction LR
    class report["report : ChoiceReport"] {
        fromSave = true
        showAll = false
        gameCleared = true
        inProgressChapter = 10
        chapters = [3, 8, 10, 14]
    }
    class night["night : ChoiceEntryReport (ch14-night-visit)"] {
        multiple = true
        answers = Tifa, Aerith ✓, Barret
        reached = true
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
