# Architecture

## Modules (UML component diagram)

ES modules loaded by the browser directly (`<script type="module" src="src/main.js">`), no bundler. `scripts/build.js` only copies them into `dist/`.

```mermaid
classDiagram
    direction LR

    class index_html["index.html"] {
        <<page>>
        #drop-zone : label
        #save-input : input[type=file]
        #error / #error-text : alert
        #results : section
        CSP: script-src 'self', connect-src 'none'
    }

    class main_js["main.js"] {
        <<entry point · side effects>>
        -ui : page element refs
        -formatDate(timestamp) string
        -handleFile(file) Promise~void~
        -showReport(nodes) void
        -showError(message) void
        -setDragging(isDragging) void
        -wireDropZone() void
    }

    class view_js["view.js"] {
        <<report → DOM nodes>>
        +renderReport(report, file) Node[]
        +el(tag, options, children) HTMLElement
        -playLogSections(report) Node[]
        -playLogRow(row) Node
        -rowSummary(row) Node
        -enemySkillsDetails(row) Node
        -missingEnemiesDetails(row) Node
        -itemsDetails(row) Node
        -missingDetails(items, renderMissing, footer) Node
        -statusList(items, renderItem) Node
        -statusListItem(done, name, lines) Node
        -battleLogSection(items) Node
        -battleLogTable(items) Node
        -battleLogRow(item) Node
        -tick(achieved, shortLabel, index) Node
        -intermissionNotice() Node
        -icon(name, className) SVGElement
    }

    class playlog_report_js["playlog-report.js"] {
        <<pure functions>>
        +buildPlayLogReport(bytes) PlayLogReport
        +requireSlotSave(bytes) Uint8Array
        +isIntermissionSave(bytes) boolean
        +chapterLabel(bytes) string|null
        +isStoryFlagSet(bytes, flag) boolean
        +inventoryCounts(bytes) Map
        +learnedSkillIds(bytes) Set~number~
        +enemyRecord(bytes, recordIndex) EnemyRecord
        +battleLog(record) BattleLog
        +SaveFormatError
        -uint32At(bytes, offset) number
        -playLogRow(id, label, items, done) PlayLogRow
        -flagRow(bytes, id, label, items) PlayLogRow
        -heldItems(bytes, items) HeldItem[]
        -enemyBookRow(bytes, id, label, bit) PlayLogRow
    }

    class enemy_names_js["enemy-names.js"] {
        <<pure functions>>
        +enemyIntelEntry(key, intel) IntelEntry
        +tidyInternalName(key) string
    }

    class save_format_js["save-format.js"] {
        <<frozen data>>
        +SAVE_LAYOUT
        +ENEMY_RECORD_BITS
        +BATTLE_LOG_ENTRIES
        +ENEMY_SKILLS
        +ENEMY_SKILL_PREREQUISITE
        +CHAPTER_14_RESOLUTIONS
        +CHAPTER_TITLES
        +SEEN_DRESS_FIRST_FLAG = 150
        +DRESSES
    }

    class data_js["data/*.js"] {
        <<generated frozen catalogues>>
        BATTLE_REPORTS, COLOSSEUM_COURSES, ODD_JOBS
        MANUSCRIPTS, MUSIC_DISCS, WEAPONS, HARD_CHAPTERS
        ENEMY_BOOK, ENEMY_INTEL, ENEMY_AREAS
    }

    class hints_js["hints.js"] {
        <<frozen data>>
        +ITEM_HINTS
    }

    class app_css["app.css (built)"] {
        <<Tailwind 4 + daisyUI 5>>
        mako-light / mako-dark themes
        .playlog-grid
    }

    index_html ..> main_js : loads module
    index_html ..> app_css : stylesheet
    main_js ..> playlog_report_js : buildPlayLogReport, SaveFormatError
    main_js ..> view_js : renderReport
    view_js ..> save_format_js : BATTLE_LOG_ENTRIES, ENEMY_SKILL_PREREQUISITE
    playlog_report_js ..> save_format_js : layout + catalogues
    playlog_report_js ..> data_js : catalogues
    playlog_report_js ..> hints_js : ITEM_HINTS
    playlog_report_js ..> enemy_names_js : enemyIntelEntry
    enemy_names_js ..> data_js : ENEMY_INTEL
```

### Layering rules

| Module | May | Must not |
|---|---|---|
| `save-format.js`, `data/*.js`, `hints.js` | export frozen constants | import anything, or contain logic |
| `enemy-names.js` | turn an internal enemy key into a number and a display name | touch bytes, the DOM or I/O |
| `playlog-report.js` | read bytes and return new plain values | touch `document`, `window`, time, or the file API |
| `view.js` | create detached nodes with `document.createElement` | read or change the live page, or parse bytes |
| `main.js` | handle events, read files, format the date, put nodes into the page | contain save-format or rendering rules |

This keeps the parts that matter testable. The tests build fake saves in memory (or rebuild one from `tests/fixtures/real-save.json`) and check the pure layer without a browser or mocks.

## HTML skeleton (`index.html`)

`index.html` is static. At runtime only `#error` and `#results` change, and `#drop-zone` gets the `data-compact` attribute (and `data-dragging` while a file is dragged over it).

```mermaid
flowchart TB
    body["body · bg-base-100"] --> main["main · min-h-dvh"]
    main --> hdr["header<br/>h1 + one-line intro"]
    main --> drop["label#drop-zone.card-dash<br/>(contains input#save-input)<br/>tall → one row once data-compact is set"]
    main --> error["div#error.alert<br/>hidden until a bad file"]
    main --> results["section#results<br/>hidden · filled by main.js"]
    main --> footer["footer · mt-auto<br/>'Where is my save file?' details, links to the other FF7R tools, licence line"]
    results -.-> generated["file line + chapter badge<br/>.playlog-grid: 15 rows + Battle Log<br/>(or the INTERmission notice)"]
```

## Build and deploy (UML deployment view)

The browser never loads Tailwind or daisyUI. They run once at build time and produce a single static `app.css`, so the page needs no CDN and the CSP can stay at `'self'`.

```mermaid
flowchart TB
    subgraph repo["GitHub repo (SHA-256)"]
        src["src/*.js · src/data/*.js<br/>src/app.css · index.html"]
        tests["tests/*.test.js<br/>tests/fixtures/real-save.json"]
    end
    subgraph ci["GitHub Actions · pages.yml"]
        clone["git clone<br/>(actions/checkout can't<br/>fetch SHA-256 repos)"] --> npmci["npm ci"]
        npmci --> test["npm test<br/>node --test"]
        test --> build["npm run build<br/>tailwindcss → dist/app.css<br/>scripts/build.js → dist/"]
        build --> upload["upload-pages-artifact<br/>(dist/)"]
        upload --> deploy["deploy job: deploy-pages<br/>(separate job, needs: build)"]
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

A failing unit test stops the workflow before `deploy`, so a broken reader can't go live. `scripts/carve-save-fixture.js` is a developer tool: it writes `tests/fixtures/real-save.json` from a local save and is not part of the build.
