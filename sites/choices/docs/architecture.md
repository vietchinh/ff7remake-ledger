# Architecture

> **Spoiler warning:** names scenes and outcomes from the whole game.

## Modules (UML component diagram)

Six ES modules, loaded by the browser directly (`<script type="module" src="src/main.js">`), no bundler. `+` is exported, `-` is private to the module. Mermaid can't show braces in members, so options objects are written flat: `gatedEntry(entry, isSet, reached, showAll)` is `gatedEntry(entry, isSet, { reached, showAll })`, and `renderReport(report, file, layout)` is `renderReport(report, file, { layout })`.

```mermaid
classDiagram
    direction LR

    class index_html["index.html"] {
        <<page>>
        drop-zone : label
        save-input : input type=file
        error / error-text : alert
        layout radios : List (dropdowns) / Timeline
        show-all : switch "Show chapters ahead of you too"
        results : section (aria-live)
        CSP: script-src 'self', connect-src 'none'
    }

    class main_js["main.js"] {
        <<entry point · side effects>>
        -ui : page element refs
        -loaded : bytes + FileInfo, or null
        -selectedLayout() string
        -formatDate(timestamp) string
        -reportToShow(save, showAll) ReportAndFile or null
        -render(focus) void
        -showReport(nodes, focus) void
        -hideReport() void
        -showError(message) void
        -withTransition(update) void
        -handleFile(file) Promise~void~
        -setDragging(isDragging) void
        -wireDropZone() void
    }

    class view_js["view.js"] {
        <<report → DOM nodes>>
        +renderReport(report, file, layout) Node[]
        +el(tag, options, children) HTMLElement
        -LAYOUTS : dropdowns, timeline
        -chapterCard(chapter) Node
        -categoryBlock(group) Node
        -choiceItem(entry) / taskItem(entry) Node
        -timelineChapter(chapter, index, chapters) Node
        -timelineChoice(entry) / timelineTasks(group) Node
        -choiceParts(entry, answers) Node[]
        -answerList(answers, multiple) / fork(entry) Node
        -explainNode(explain, reached) Node[]
        -yoursLine(yours, reached, chapterSelect) Node
        -routeLine(yours) Node[]
        -plannerNode(plans) Node[]
        -ruleGuide(rules, matched) Node
        -jobRange(range) string
        -disclosure(className, title, content) Node
        -fullMapNote / inProgressNote / replayNote / emptyNote
    }

    class choice_report_js["choice-report.js"] {
        <<pure functions>>
        +buildChoiceReport(bytes, showAll) ChoiceReport
        +buildFullMap() ChoiceReport
        +requireSlotSave(bytes) Uint8Array
        +storyFlagReader(bytes) IsSet
        +progress(isSet) Progress
        +evaluateEntry(entry, isSet) EntryView or null
        +chapter14Visitor(isSet) Yours
        +SaveFormatError
        -reportFromFlags(isSet, showAll, fromSave) ChoiceReport
        -gatedEntry(entry, isSet, reached, showAll) EntryView or null
        -notReachedEntry(entry) EntryView
        -evaluateChoice / evaluateTask(entry, isSet)
        -chosenAnswers(entry, isSet)
        -visitorExplanation(isSet, fromSave, gameCleared) Explanation
        -groupByCategory(entries) CategoryGroup[]
    }

    class planner_js["chapter14-planner.js"] {
        <<pure functions>>
        +ruleIndexOf(state) number
        +visitorOf(state) string
        +planFor(target, current) Plan
        +planAll(current) Plan[3]
        -statesAfter(state, replay) State[]
        -leastEffort(replay, target, current) State
        -stepsFor(replay, target, state) Step[]
        -countRange(key, target, state, otherKey, otherValues) Range
    }

    class catalogue_js["data/catalogue.js"] {
        <<frozen data>>
        +CATEGORIES
        +CHAPTERS
        +CHAPTER_14_VISITOR
    }

    class save_format_js["save-format.js"] {
        <<frozen data>>
        +SAVE_LAYOUT
        +CHAPTER_COUNT = 18
        +PROGRESS_FLAGS
    }

    class app_css["app.css (built)"] {
        <<Tailwind 4 + daisyUI 5>>
        Material 3 colour roles as themes
    }

    index_html ..> main_js : loads module
    index_html ..> app_css : stylesheet
    main_js ..> choice_report_js : buildChoiceReport, buildFullMap, requireSlotSave, SaveFormatError
    main_js ..> view_js : renderReport
    choice_report_js ..> planner_js : planAll, ruleIndexOf
    choice_report_js ..> catalogue_js : CATEGORIES, CHAPTERS, CHAPTER_14_VISITOR
    choice_report_js ..> save_format_js : SAVE_LAYOUT, PROGRESS_FLAGS
    planner_js ..> catalogue_js : CHAPTER_14_VISITOR.rules
```

`IsSet` is the `(flag: number) => boolean` function `storyFlagReader` returns. Every report function takes it instead of the bytes, so tests can pass a plain predicate such as `(f) => f === 7225`.

### Layering rules

| Module | May | Must not |
|---|---|---|
| `save-format.js`, `data/catalogue.js` | export frozen constants (the catalogue's rule tests are tiny pure functions) | import from other modules, read bytes, or touch the page |
| `choice-report.js`, `chapter14-planner.js` | read bytes or flags and return new plain values | touch `document`, `window`, time, or the file API |
| `view.js` | create detached nodes with `document.createElement` | read or change the live page, or parse bytes |
| `main.js` | handle events, read files, put nodes into the page, format dates | contain spoiler, save-format or rendering rules |

This keeps the parts that matter testable. The tests build fake saves in memory (`tests/save-fixtures.js`) and render through a tiny `document` shim (`tests/dom-shim.js`), so the spoiler rules are checked on the words a player would read, without a browser or mocks.

## HTML skeleton (`index.html`)

`index.html` is static. At runtime only the error alert and the results section change, and the drop zone gets the `is-compact` / `is-dragging` classes.

```mermaid
flowchart TB
    body["body"] --> main["main"]
    main --> hdr["header<br/>h1 + intro + 'How it works ↗' (repo link)"]
    main --> drop["label drop-zone<br/>(contains input save-input)<br/>tall → is-compact row once a save is loaded"]
    main --> error["div error (alert)<br/>hidden until a bad file"]
    main --> controls["Display options<br/>View: List / Timeline (radio group)<br/>'Show chapters ahead of you too' switch"]
    main --> results["section results<br/>hidden · filled by main.js"]
    main --> footer["footer<br/>'Where is my save file?' + other FF7R tools + licence"]
    results -.-> generated["summaryLine + notes<br/>List: chapterCard × n<br/>Timeline: timelineChapter × n"]
```

## Build and deploy (UML deployment view)

The browser never loads Tailwind or daisyUI. They run once at build time and produce a single static `app.css`, so the page needs no CDN and the CSP can stay at `'self'`. The catalogue ships as an ES module because the CSP also blocks `fetch`.

```mermaid
flowchart TB
    subgraph repo["GitHub repo (SHA-256)"]
        src["src/*.js, src/data/*.js<br/>src/app.css<br/>index.html"]
        tests["tests/*.test.js"]
    end
    subgraph ci["GitHub Actions · pages.yml"]
        clone["git clone"] --> npmci["npm ci"]
        npmci --> test["npm test<br/>node --test"]
        test --> build["npm run build<br/>tailwindcss → dist/app.css<br/>scripts/build.js → dist/"]
        build --> upload["upload-pages-artifact<br/>(dist/)"]
        upload --> deploy["deploy-pages"]
    end
    subgraph pages["GitHub Pages"]
        site["index.html · app.css · src/**/*.js"]
    end
    subgraph browser["User's browser"]
        page["page + CSP"]
        sav[/"local .sav file"/]
    end
    repo -- "push to main" --> clone
    deploy --> site
    site -- "HTTPS GET" --> page
    sav -- "File API, in memory only" --> page
```

A failing test (including the spoiler-wording tests) stops the workflow before deploy.
