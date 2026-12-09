# Data model

> **Spoiler warning:** the example names the Chapter 14 visitors and how each is reached.

All values passed between modules are plain objects. The catalogue and save layout are frozen; the report is built fresh on every render and never changed afterwards. The only class with behaviour is `SaveFormatError`.

Each class below is an exported TypeScript type with the same name (all fields `readonly`), in the module named in its stereotype: catalogue types in `data/catalogue.ts`, report types in `choice-report.ts`, `Plan` and `Step` in `chapter14-planner.ts`, `FileInfo` in `view.ts`. `State` is `VisitorState` in code. `Entry` and `EntryView` are unions discriminated on `kind`, and `Step` on its `kind` (`jobs` or `checkFirst`).

## Catalogue (UML class diagram)

What `src/data/catalogue.ts` and `src/save-format.ts` hold. Entries carry only bit numbers and our own wording.

```mermaid
classDiagram
    direction TB

    class SaveLayout {
        <<save-format.ts · SAVE_LAYOUT>>
        size = 9434752
        magic = "RESD"
        magicOffset = 0x10
        storyFlagsOffset = 0x42780
    }

    class ProgressFlags {
        <<save-format.ts · PROGRESS_FLAGS>>
        chapterVisitedFirst = 850
        chapterStartedFirst = 800
        gameCleared = 1010
    }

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

## Report (UML class diagram)

What `buildChoiceReport` / `buildFullMap` return and `renderReport` reads.

```mermaid
classDiagram
    direction TB

    class ChoiceReport {
        <<choice-report.ts · buildChoiceReport() / buildFullMap()>>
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
        entries : EntryView[]
    }

    class EntryView {
        <<abstract>>
        kind, id, category, title
        note? : string
        reached : boolean
    }

    class ChoiceView {
        multiple : boolean
        answers : AnswerView[]
        explain? : Explanation
    }

    class AnswerView {
        label : string
        chosen : boolean
    }

    class TaskView {
        status : done · missed · open · notReached
    }

    class Explanation {
        <<visitorExplanation()>>
        rules : RuleText[5]
        yours : Yours or null
        chapterSelect : boolean
        plans : Plan[3] or null
    }

    class RuleText {
        visitor : string
        text : string
    }

    class State {
        <<chapter14-planner.ts>>
        tifa : 0..6
        aerith : 0..6
        first : "aerith" · "tifa" · null
    }

    class Yours {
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

    class FileInfo {
        <<main.ts → view.ts>>
        name : string
        modifiedText : string
    }

    class SaveFormatError {
        <<Error>>
        message : string
    }

    ChoiceReport "1" *-- "*" ChapterReport
    ChapterReport "1" *-- "*" CategoryGroup
    CategoryGroup "1" *-- "1..*" EntryView
    EntryView <|-- ChoiceView
    EntryView <|-- TaskView
    ChoiceView "1" *-- "*" AnswerView
    ChoiceView --> Explanation
    Explanation *-- RuleText
    Explanation --> Yours
    Explanation *-- Plan
    Yours --|> State : spreads
    Plan "1" *-- "*" Step
    ChoiceReport ..> Progress : built from
```

Notes:

- `reached: false` only appears with the "chapters ahead" switch on (or the full map). Such an entry lists every answer with `chosen: false`; a task gets `status: "notReached"`.
- Every entry with `explain` in one report shares the same `Explanation` value, computed once per report.
- `Step.min` / `max` are set for `kind: "jobs"` only. `who` is whose odd jobs to clear, or whom to check on first.
- `FileInfo` is built in `main.ts`, the only place that formats dates, so `view.ts` stays independent of the clock and locale.

## Example (UML object diagram)

The report for a synthetic save used in `tests/timeline.test.ts`: the game finished, Chapter 10 being replayed, all six Chapter 3 odd jobs cleared, two Chapter 8 odd jobs cleared, Tifa checked on first, the route record still on Aerith.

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
    class night["night : ChoiceView (ch14-night-visit)"] {
        multiple = true
        answers = Tifa, Aerith ✓, Barret
        reached = true
    }
    class explain["explain : Explanation"] {
        chapterSelect = true
    }
    class yours["yours : Yours"] {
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
