# Architecture

## Modules (UML component diagram)

The modules are TypeScript (`src/**/*.ts`), compiled one-to-one by `tsc -p tsconfig.build.json` into plain ES modules in `dist/src/**/*.js`, which the browser loads directly (`<script type="module" src="src/main.js">`). There is no bundler, and `dist/` contains no `.ts` files. See [Toolchain](#toolchain).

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

    class main_js["main.ts"] {
        <<entry point · side effects>>
        -ui : page element refs
        -dateFormat : Intl.DateTimeFormat
        -requireElement(id, kind) HTMLElement
        -handleFirstFile(files) void
        -handleFile(file) Promise~void~
        -showReport(nodes) void
        -showError(message) void
        -setDragging(isDragging) void
        -wireDropZone() void
    }

    class view_js["view.ts"] {
        <<report → DOM nodes>>
        +renderReport(report, file) Child[]
        +el(tag, options, children) HTMLElement
        -playLogSections(rows) Node[]
        -playLogRow(row) Node
        -rowDetails(row) Node
        -rowSummary(row) Node
        -enemySkillsDetails(row) Node
        -missingEnemiesDetails(row) Node
        -itemsDetails(items) Node
        -missingDetails(items, renderMissing, footer) Node
        -statusList(items, renderItem) Node
        -statusListItem(isDone, name, lines) Node
        -battleLogSection(items) Node
        -battleLogTable(items) Node
        -battleLogRow(item) Node
        -tick(isAchieved, shortLabel, index) Node
        -intermissionNotice() Node
        -icon(name, className) SVGElement
    }

    class playlog_report_js["playlog-report.ts"] {
        <<pure functions>>
        +buildPlayLogReport(bytes) PlayLogReport
        +requireSlotSave(bytes) SlotSave
        +isIntermissionSave(save) boolean
        +currentChapter(save) number|null
        +chapterLabel(save) string|null
        +isStoryFlagSet(save, flag) boolean
        +inventoryCounts(save) Map
        +learnedSkillIds(save) Set~number~
        +enemyRecord(save, recordIndex) EnemyRecord
        +battleLog(record) BattleLog
        +SaveFormatError
        -uint32At(bytes, offset) number
        -byteAt(bytes, offset) number
        -playLogRow(heading, items) Row
        -flagRow(save, heading, items) FlagItemRow
        -heldItems(counts, items) HeldItem[]
        -enemyBookRow(save, heading) EnemyRow
    }

    class enemy_names_js["enemy-names.ts"] {
        <<pure functions>>
        +enemyIntelEntry(key, intel) IntelEntry
        -tidyInternalName(key) string
    }

    class save_format_js["save-format.ts"] {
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

    class data_js["data/*.ts"] {
        <<generated frozen catalogues>>
        BATTLE_REPORTS, COLOSSEUM_COURSES, ODD_JOBS
        MANUSCRIPTS, MUSIC_DISCS, WEAPONS, HARD_CHAPTERS
        ENEMY_BOOK, ENEMY_INTEL, ENEMY_AREAS
    }

    class hints_js["hints.ts"] {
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
| `save-format.ts`, `data/*.ts`, `hints.ts` | export frozen constants | import anything, or contain logic |
| `enemy-names.ts` | turn an internal enemy key into a number and a display name | touch bytes, the DOM or I/O |
| `playlog-report.ts` | read bytes and return new plain values | touch `document`, `window`, time, or the file API |
| `view.ts` | create detached nodes with `document.createElement` | read or change the live page, or parse bytes |
| `main.ts` | handle events, read files, format the date, put nodes into the page | contain save-format or rendering rules |

`SlotSave` is a branded `Uint8Array` that only `requireSlotSave` returns, so every function that reads at a `SAVE_LAYOUT` offset can only be given bytes that were checked to be a whole slot save.

This keeps the parts that matter testable. The tests build fake saves in memory (or rebuild one from `tests/fixtures/real-save.json`) and check the pure layer without a browser or mocks.

## HTML skeleton (`index.html`)

`index.html` is static. At runtime only `#error` and `#results` change, and `#drop-zone` gets the `data-compact` attribute (and `data-dragging` while a file is dragged over it).

```mermaid
flowchart TB
    body["body · bg-base-100"] --> main["main · min-h-dvh"]
    main --> hdr["header<br/>h1 + one-line intro"]
    main --> drop["label#drop-zone.card-dash<br/>(contains input#save-input)<br/>tall → one row once data-compact is set"]
    main --> error["div#error.alert<br/>hidden until a bad file"]
    main --> results["section#results<br/>hidden · filled by main.ts"]
    main --> footer["footer · mt-auto<br/>'Where is my save file?' details, links to the other FF7R tools, licence line"]
    results -.-> generated["file line + chapter badge<br/>.playlog-grid: 15 rows + Battle Log<br/>(or the INTERmission notice)"]
```

## Build and deploy (UML deployment view)

The browser never loads Tailwind or daisyUI. They run once at build time and produce a single static `app.css`, so the page needs no CDN and the CSP can stay at `'self'`.

```mermaid
flowchart TB
    subgraph repo["GitHub repo (SHA-256)"]
        src["src/*.ts · src/data/*.ts<br/>src/app.css · index.html"]
        tests["tests/*.test.ts<br/>tests/fixtures/real-save.json"]
    end
    subgraph ci["GitHub Actions · pages.yml"]
        clone["git clone<br/>(actions/checkout can't<br/>fetch SHA-256 repos)"] --> npmci["npm ci"]
        npmci --> test["npm run check<br/>tsc --noEmit · eslint · node --test"]
        test --> build["npm run build<br/>tailwindcss → dist/app.css<br/>tsc -p tsconfig.build.json → dist/src/**/*.js<br/>scripts/build.ts → minify dist/src/**/*.js (esbuild)<br/>and dist/index.html (html-minifier-terser)"]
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

A type error, a lint error or warning, or a failing unit test stops the workflow before `deploy`, so a broken reader can't go live. `scripts/carve-save-fixture.ts` is a developer tool: it writes `tests/fixtures/real-save.json` from a local save and is not part of the build.

## Toolchain

| Command | What it runs |
|---|---|
| `npm run typecheck` | `tsc --noEmit` over `src/`, `tests/` and `scripts/` (`tsconfig.json`: `strict` plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and the other extra strictness flags) |
| `npm run lint` | ESLint (`eslint.config.js`): typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, unicorn `recommended`, `@eslint/js` recommended and a few extra rules; zero warnings allowed. Each rule the config turns off says why |
| `npm test` | `node --test "tests/**/*.test.ts"`: Node runs the `.ts` tests directly by stripping the types (Node ≥ 22.18) |
| `npm run check` | all three, as CI does |
| `npm run build` | Tailwind → `dist/app.css`, `tsc -p tsconfig.build.json` → `dist/src/**/*.js`, then `scripts/build.ts` fails if any `.ts` file reached `dist/`, minifies each module on its own with esbuild (no bundling: same file names, imports and CSP) and writes a minified `index.html` (html-minifier-terser). The readable source is the repository |

The code only uses TypeScript syntax that can be erased (`erasableSyntaxOnly`: no enums, namespaces or parameter properties), and imports name the `.ts` file (`import { x } from "./save-format.ts"`). `tsc` rewrites those to `.js` when it emits. `tsconfig.build.json` covers `src/` only and loads no Node types, so browser code can't use Node APIs; `@types/node` is for the tests and scripts.
