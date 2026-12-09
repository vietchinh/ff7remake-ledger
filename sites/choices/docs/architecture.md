# Architecture

> **Spoiler warning:** names scenes and outcomes from the whole game.

## Modules (UML component diagram)

Six TypeScript modules in `src/`. `tsc` compiles each to a plain ES module in `dist/src/` (`main.ts` → `main.js`), which the browser loads directly (`<script type="module" src="src/main.js">`); there is no bundler. `+` is exported, `-` is private to the module. Mermaid can't show braces in members, so options objects are written flat: `gatedEntry(entry, isSet, reached, showAll)` is `gatedEntry(entry, isSet, { reached, showAll })`, and `renderReport(report, file, layout)` is `renderReport(report, file, { layout })`.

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

    class main_ts["main.ts"] {
        <<entry point · side effects>>
        -ui : page element refs
        -loaded : bytes + FileInfo, or null
        -pageElement(id, type) T
        -selectedLayout() Layout
        -formatDate(timestamp) string
        -reportToShow(save, showAll) ReportAndFile or null
        -render(focus) void
        -showReport(nodes, focus) void
        -hideReport() void
        -showError(message) void
        -withTransition(update) void
        -handleFile(file) Promise~void~
        -errorMessage(error) string
        -openFile(file) void
        -setDragging(isDragging) void
        -wireDropZone() void
    }

    class view_ts["view.ts"] {
        <<report → DOM nodes>>
        +renderReport(report, file, layout) HTMLElement[]
        +el(tag, options, children) HTMLElement
        -LAYOUTS : dropdowns, timeline
        -chapterCard(chapter) Node
        -categoryBlock(group) Node
        -listItem(entry) Node
        -choiceItem(entry) / taskItem(entry) Node
        -timelineChapter(chapter, index, chapters) Node
        -timelineGroup(group) Node[]
        -timelineChoice(entry) / timelineTasks(label, tasks) Node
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

    class choice_report_ts["choice-report.ts"] {
        <<pure functions>>
        +buildChoiceReport(bytes, showAll) ChoiceReport
        +buildFullMap() ChoiceReport
        +requireSlotSave(bytes) SlotSave
        +storyFlagReader(bytes) FlagTest
        +progress(isSet) Progress
        +evaluateEntry(entry, isSet) EntryView or null
        +chapter14Visitor(isSet) Yours
        +SaveFormatError
        -reportFromFlags(isSet, showAll, fromSave) ChoiceReport
        -gatedEntry(entry, isSet, reached, showAll) EntryView or null
        -notReachedEntry(entry) EntryView
        -EVALUATORS : choice, task (typed by kind)
        -evaluateChoice / evaluateTask(entry, isSet)
        -chosenAnswers(entry, isSet)
        -firstChecked(isSet) CheckedFirst
        -visitorExplanation(isSet, fromSave, gameCleared) Explanation
        -groupByCategory(entries) CategoryGroup[]
    }

    class planner_ts["chapter14-planner.ts"] {
        <<pure functions>>
        +ruleIndexOf(state) number
        +visitorOf(state) Visitor
        -matchingRule(state) MatchedRule
        +planFor(target, current) Plan
        +planAll(current) Plan[3]
        -statesAfter(state, replay) State[]
        -leastEffort(replay, target, current) State
        -stepsFor(replay, target, state) Step[]
        -countRange(target, state, varying) Range
        -widestRange(from, works) Range
    }

    class catalogue_ts["data/catalogue.ts"] {
        <<frozen data>>
        +CATEGORIES
        +CHAPTERS
        +CHAPTER_14_VISITOR
    }

    class save_format_ts["save-format.ts"] {
        <<frozen data>>
        +SAVE_LAYOUT
        +CHAPTER_COUNT = 18
        +PROGRESS_FLAGS
    }

    class app_css["app.css (built)"] {
        <<Tailwind 4 + daisyUI 5>>
        Material 3 colour roles as themes
    }

    index_html ..> main_ts : loads module
    index_html ..> app_css : stylesheet
    main_ts ..> choice_report_ts : buildChoiceReport, buildFullMap, requireSlotSave, SaveFormatError
    main_ts ..> view_ts : renderReport
    choice_report_ts ..> planner_ts : planAll, ruleIndexOf, visitorOf
    choice_report_ts ..> catalogue_ts : CATEGORIES, CHAPTERS, CHAPTER_14_VISITOR
    choice_report_ts ..> save_format_ts : SAVE_LAYOUT, PROGRESS_FLAGS
    planner_ts ..> catalogue_ts : CHAPTER_14_VISITOR.rules
```

`FlagTest` is the `(flag: number) => boolean` function `storyFlagReader` returns. Every report function takes it instead of the bytes, so tests can pass a plain predicate such as `(f) => f === 7225`.

### Layering rules

| Module | May | Must not |
|---|---|---|
| `save-format.ts`, `data/catalogue.ts` | export frozen constants (the catalogue's rule tests are tiny pure functions) | import from other modules, read bytes, or touch the page |
| `choice-report.ts`, `chapter14-planner.ts` | read bytes or flags and return new plain values | touch `document`, `window`, time, or the file API |
| `view.ts` | create detached nodes with `document.createElement` | read or change the live page, or parse bytes |
| `main.ts` | handle events, read files, put nodes into the page, format dates | contain spoiler, save-format or rendering rules |

This keeps the parts that matter testable. The tests build fake saves in memory (`tests/save-fixtures.ts`) and render through a tiny `document` shim (`tests/dom-shim.ts`), so the spoiler rules are checked on the words a player would read, without a browser or mocks.

### Toolchain

| Step | Tool | What it enforces |
|---|---|---|
| `npm run typecheck` | `tsc --noEmit` with `tsconfig.json` | `strict` plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature` and friends, over `src/`, `tests/` and `scripts/`. `erasableSyntaxOnly` (no enums, namespaces or parameter properties) keeps every file runnable by Node's type stripping. |
| `npm run lint` | ESLint (`eslint.config.js`), zero warnings | typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, unicorn `recommended`, `@eslint/js` recommended, plus `eqeqeq`, `complexity` ≤ 10, `max-depth` 3, `max-params` 3, exhaustive `switch`, type-only imports, no floating promises. Every rule turned off says why in the config. |
| `npm test` | `node --test "tests/**/*.test.ts"` | Runs the `.ts` tests directly (Node ≥ 22.18 strips the types; no build step). |
| `npm run build` | Tailwind CLI, `tsc -p tsconfig.build.json`, `scripts/build.ts` | `src/**/*.ts` → `dist/src/**/*.js` (imports are written with `.ts` and rewritten to `.js`). The build config has no Node types, so browser code can't use a Node API. |
| (in `npm run build`) | esbuild, html-minifier-terser (`scripts/build.ts`) | Minifies each emitted module on its own (no bundling: same file names, imports and CSP) and `index.html`. The readable source is the repository. |

`npm run check` runs typecheck, lint and test; CI runs it before the build.

The catalogue entries and report entries are discriminated unions on `kind` (`ChoiceEntry | TaskEntry`, `ChoiceView | TaskView`), and the `EVALUATORS` lookup is a mapped type over `kind`, so each evaluator only ever receives its own kind of entry.

## HTML skeleton (`index.html`)

`index.html` is static. At runtime only the error alert and the results section change, and the drop zone gets the `is-compact` / `is-dragging` classes.

```mermaid
flowchart TB
    body["body"] --> main["main"]
    main --> hdr["header<br/>h1 + intro + 'How it works ↗' (repo link)"]
    main --> drop["label drop-zone<br/>(contains input save-input)<br/>tall → is-compact row once a save is loaded"]
    main --> error["div error (alert)<br/>hidden until a bad file"]
    main --> controls["Display options<br/>View: List / Timeline (radio group)<br/>'Show chapters ahead of you too' switch"]
    main --> results["section results<br/>hidden · filled by main.ts"]
    main --> footer["footer<br/>'Where is my save file?' + other FF7R tools + licence"]
    results -.-> generated["summaryLine + notes<br/>List: chapterCard × n<br/>Timeline: timelineChapter × n"]
```

## Build and deploy (UML deployment view)

The browser never loads Tailwind, daisyUI or TypeScript. They run once at build time and produce a single static `app.css` and plain `.js` modules, so the page needs no CDN and the CSP can stay at `'self'`. The catalogue ships as an ES module because the CSP also blocks `fetch`. `dist/` contains no `.ts` files; `scripts/build.ts` checks that.

```mermaid
flowchart TB
    subgraph repo["GitHub repo (SHA-256)"]
        src["src/*.ts, src/data/*.ts<br/>src/app.css<br/>index.html"]
        tests["tests/*.test.ts"]
    end
    subgraph ci["GitHub Actions · pages.yml"]
        clone["git clone"] --> npmci["npm ci"]
        npmci --> test["npm run check<br/>tsc --noEmit · eslint · node --test"]
        test --> build["npm run build<br/>tailwindcss → dist/app.css<br/>tsc -p tsconfig.build.json → dist/src/*.js<br/>scripts/build.ts → minify dist/src/**/*.js (esbuild)<br/>and dist/index.html (html-minifier-terser)"]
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
