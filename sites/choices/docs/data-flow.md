# Data flow: from `.sav` to HTML

> **Spoiler warning:** names scenes, odd jobs and the Chapter 14 night visit rule.

## 1. Load, render and the two switches (UML sequence diagram)

What happens when a user drops a save on the page (or picks one), then changes the view or the spoiler switch. Both switches redraw from the bytes already in memory; the file is never read twice.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant DZ as Drop zone<br/>(drop-zone, save-input)
    participant Ctl as Display options<br/>(layout radios, show-all)
    participant Main as main.ts
    participant File as File API<br/>(browser)
    participant Report as choice-report.ts
    participant Plan as chapter14-planner.ts
    participant View as view.ts
    participant Results as Results section

    User->>DZ: drop file / choose file
    DZ->>Main: "drop" or "change" event → handleFile(file)
    Main->>File: file.arrayBuffer()
    File-->>Main: ArrayBuffer (in memory only)
    Main->>Report: requireSlotSave(new Uint8Array(buffer))
    alt wrong size or no "RESD" magic
        Report-->>Main: throw SaveFormatError
        Main->>Results: showError(message) → error visible, results hidden
    else valid slot save
        Report-->>Main: the same bytes
        Main->>Main: loaded = {bytes, file: {name, modifiedText}}
        Main->>DZ: add is-compact
        Main->>Main: render({focus: true})
        Note over Main: reportToShow(loaded, showAll.checked)
        Main->>Report: buildChoiceReport(bytes, {showAll})
        Report->>Report: progress(isSet) → reached chapters, current, gameCleared
        Report->>Plan: ruleIndexOf(state) [via chapter14Visitor]
        opt game cleared (Chapter Select open)
            Report->>Plan: planAll({tifa, aerith, first})
            Plan-->>Report: Plan[3]
        end
        Report->>Report: gatedEntry(...) per entry, groupByCategory
        Report-->>Main: ChoiceReport
        Main->>View: renderReport(report, file, {layout: selectedLayout()})
        View-->>Main: Node[] (detached, List or Timeline)
        Main->>Results: showReport(nodes) → replaceChildren, focus()
        Results-->>User: chapters, answers, badges
    end

    User->>Ctl: pick List or Timeline
    Ctl->>Main: radio "change" → withTransition(render)
    Note over Main: same report rules, other layout.<br/>Cross-fades where View Transitions exist
    Main->>Report: buildChoiceReport(loaded.bytes, {showAll})
    Main->>View: renderReport(report, file, {layout})
    Main->>Results: showReport(nodes)

    User->>Ctl: toggle "Show chapters ahead of you too"
    Ctl->>Main: switch "change" → render()
    alt a save is loaded
        Main->>Report: buildChoiceReport(loaded.bytes, {showAll: on/off})
        Main->>View: renderReport(report, file, {layout})
        Main->>Results: showReport(nodes)
    else no save, switch on
        Main->>Report: buildFullMap()
        Main->>View: renderReport(report, null, {layout})
        Main->>Results: showReport(nodes)
    else no save, switch off
        Main->>Results: hideReport()
    end
```

The bytes live only in `loaded`, in memory. The CSP (`connect-src 'none'`) means they can't be sent anywhere.

## 2. The spoiler gate (UML activity diagram)

Inside `reportFromFlags` (called by `buildChoiceReport` and `buildFullMap`). Every step is a pure function of the flags and `showAll`.

```mermaid
flowchart TB
    start(["isSet, showAll, fromSave"]) --> prog["progress(isSet)<br/>gameCleared = bit 1010<br/>reached = chapters with their visited bit (850 + n − 1),<br/>or all 18 if gameCleared<br/>current = chapter with its started bit (800 + n − 1)"]
    prog --> expl["visitorExplanation(isSet, {fromSave, gameCleared})<br/>(once per report, see section 3)"]
    expl --> each["for each chapter in CHAPTERS"]
    each --> chReached{"chapter in reached?"}
    chReached -- no --> chAll{"showAll?"}
    chAll -- no --> dropCh(["left out entirely"])
    chAll -- yes --> entries
    chReached -- yes --> entries["for each entry: gatedEntry(entry, isSet, {reached, showAll})"]
    entries --> eReached{"chapter reached?"}
    eReached -- no --> fallback
    eReached -- yes --> kind{"entry.kind"}
    kind -- choice --> scene{"sceneReached:<br/>any reachedWhen bit (default: any answer bit)<br/>and every requires bit set?"}
    scene -- no --> fallback
    scene -- yes --> chosen["chosenAnswers: answers whose bits are set;<br/>fallback bits only if none are"]
    chosen --> twice{"single-answer and<br/>two answers marked?"}
    twice -- yes --> fallback
    twice -- no --> seenChoice["every answer listed, the player's marked<br/>reached: true"]
    kind -- task --> offered{"any offeredWhen or doneWhen bit?"}
    offered -- no --> fallback
    offered -- yes --> status["status: done (doneWhen) / missed (missedWhen) / open<br/>reached: true"]
    fallback{"showAll?"} -- no --> dropE(["entry left out (null)"])
    fallback -- yes --> notReached["notReachedEntry: every answer, none marked<br/>(task status notReached), reached: false"]
    seenChoice --> attach
    status --> attach
    notReached --> attach{"entry.explain?"}
    attach -- yes --> withExpl["add the report's explanation"]
    attach -- no --> group
    withExpl --> group["groupByCategory: catalogue order,<br/>empty categories dropped"]
    group --> empty{"chapter has any category?"}
    empty -- no --> dropCh2(["chapter dropped"])
    empty -- yes --> keep(["ChapterReport"])
```

What the rules guarantee:

- An unreached chapter never appears (unless the switch is on), even if its bits are set in the save.
- No totals, counts of what's left or placeholders: an empty category or chapter is dropped, not shown empty.
- A shown choice always lists every answer, with the player's marked; nothing unreached is ever marked.

## 3. Chapter 14: the visitor rule and the replay planner (UML activity diagram)

`visitorExplanation` in `choice-report.ts`, with `ruleIndexOf` and `planAll` from `chapter14-planner.ts`. The five rules are data in `CHAPTER_14_VISITOR.rules`, checked in order; the first that matches decides.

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

## 4. Report to HTML (render tree)

`renderReport` returns the summary line, the notes, and one body in the chosen layout. Each box is one small function in `view.ts`.

```mermaid
flowchart TB
    rr["renderReport(report, file, {layout}) → Node[]"] --> sl["summaryLine(file)<br/>(only with a save)"]
    rr --> notes["fullMapNote (showAll) · inProgressNote (current chapter)<br/>· replayNote (game cleared)"]
    rr --> body{"layout"}
    body -- dropdowns --> list["chapterCard × n<br/>[collapse]"]
    list --> cat["categoryBlock<br/>[list]"]
    cat --> ci["choiceItem → choiceParts(entry, answerList)"]
    cat --> ti["taskItem<br/>[badge]"]
    body -- timeline --> tl["timelineChapter × n<br/>[timeline]"]
    tl --> tc["timelineChoice → choiceParts(entry, fork)"]
    tl --> tt["timelineTasks → taskChip × n"]
    ci --> ex["explainNode (night visit only)"]
    tc --> ex
    ex --> yl["yoursLine + routeLine"]
    ex --> pn["plannerNode → planItem × n"]
    ex --> rg["ruleGuide → ruleItem × 5"]
    rr -.-> empty["emptyNote (no chapters to show)"]
```

Both layouts get the same report, so the same spoiler rules and marks; `tests/timeline.test.ts` checks that.
