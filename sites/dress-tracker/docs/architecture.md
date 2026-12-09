# Architecture

## Modules (UML component diagram)

Four TypeScript modules in `src/`. `tsc` compiles each one to a plain ES module in `dist/src/` (types removed, nothing bundled), and the browser loads them directly (`<script type="module" src="src/main.js">`).

```mermaid
classDiagram
    direction LR

    class index_html["index.html"] {
        <<page>>
        #drop-zone : label
        #save-input : input[type=file]
        #error / #error-text : alert
        #results : section (aria-live)
        CSP: script-src 'self', connect-src 'none'
    }

    class main_ts["main.ts"] {
        <<entry point · side effects>>
        -ui : page element refs
        -dateFormat : Intl.DateTimeFormat
        -requireElement(id, type) T
        -handleFile(file) Promise~void~
        -handleFirstFile(files) void
        -readErrorMessage(error) string
        -showReport(nodes) void
        -showError(message) void
        -setDragging(isDragging) void
        -wireDropZone() void
    }

    class view_ts["view.ts"] {
        <<report → DOM nodes>>
        +renderReport(report, file) HTMLDivElement[]
        +el(tag, options, children) HTMLElement
        +dressName(dress) string
        -summaryHeader(report, file) Node
        -summaryTip(missingCount) Node
        -characterCard(character) Node
        -dressRow(dress, isOwned) Node
        -dressStatusIcon(isOwned) Node
        -thisRunFooter(character) Node
        -upcomingDescription(character) string
        -progressRing(owned, total) Node
        -icon(name) SVGElement
    }

    class dress_report_ts["dress-report.ts"] {
        <<pure functions>>
        +buildDressReport(bytes) DressReport
        +missingDresses(report) MissingDress[]
        +requireSlotSave(bytes) SlotSave
        +isStoryFlagSet(bytes, flag) boolean
        +seenDressFlag(column, slot) number
        +currentChapter(save) number
        +ownedDressSlots(bytes, column) PerSlot~boolean~
        +selectedChoice(bytes, choiceFlags) DressSlot|null
        +upcomingOutcome(owned, slot) Upcoming
        +SaveFormatError
    }

    class save_format_ts["save-format.ts"] {
        <<frozen data>>
        +SAVE_LAYOUT
        +SEEN_DRESS_FIRST_FLAG = 150
        +TIFA_COSTUME_FLAGS
        +AERITH_RANK_FLAGS
        +CHARACTERS
        +DRESS_SLOTS
    }

    class app_css["app.css (built)"] {
        <<Tailwind 4 + daisyUI 5>>
        mako-light / mako-dark themes
        .drop-zone component
    }

    index_html ..> main_ts : loads module
    index_html ..> app_css : stylesheet
    main_ts ..> dress_report_ts : buildDressReport, SaveFormatError
    main_ts ..> view_ts : renderReport
    view_ts ..> dress_report_ts : missingDresses
    dress_report_ts ..> save_format_ts : layout + catalogue
```

### Layering rules

| Module | May | Must not |
|---|---|---|
| `save-format.ts` | export frozen constants and the types that describe them | import anything, or contain logic |
| `dress-report.ts` | read bytes and return new plain values | touch `document`, `window`, time, or the file API |
| `view.ts` | create detached nodes with `document.createElement` | read or change the live page, or parse bytes |
| `main.ts` | handle events, read files, put nodes into the page | contain save-format or rendering rules |

This keeps the parts that matter testable. `tests/dress-report.test.ts` builds fake saves in memory and checks the pure layer without a browser or mocks. `tests/real-saves.test.ts` runs only when `FF7R_SAVE_DIR` points at a folder of real saves, and only reads them.

## Toolchain

| Tool | What it does here |
|---|---|
| TypeScript (`tsconfig.json`) | `npm run typecheck`: checks `src/`, `tests/` and `scripts/` together with `strict` plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and the other strict flags. `erasableSyntaxOnly` keeps to syntax Node can strip (no enums, namespaces or parameter properties). |
| TypeScript (`tsconfig.build.json`) | `npm run build`: emits only `src/` to `dist/src/*.js`, without Node's types, so `src/` can't use a Node API. Relative imports are written with `.ts` and rewritten to `.js`. No source maps. |
| esbuild + html-minifier-terser (`scripts/build.ts`) | `npm run build`: minifies each emitted module on its own (no bundling, so file names, imports and the CSP stay the same) and minifies `index.html`. The readable source is the repository. |
| Node (>= 22.18; CI uses 24) | Runs `tests/*.test.ts` (`node --test "tests/**/*.test.ts"`) and `scripts/build.ts` straight from TypeScript with its built-in type stripping. |
| ESLint (`eslint.config.js`) | `npm run lint`, zero warnings allowed: typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, unicorn `recommended`, `@eslint/js` recommended, and extra rules (eqeqeq, no-console, complexity 10, max-depth 3, max-params 3, exhaustive switches, type-only imports). Each rule turned off has its reason next to it in the config. |

`npm run check` runs typecheck, lint and tests; CI runs it before every build.

## HTML skeleton (`index.html`)

`index.html` is static and designed to fit one screen (checked at 1280×800, 1366×768 and 1920×1080). At runtime only `#error` and `#results` change, and `#drop-zone` gets the `.is-compact` class. Technical background lives in this repo, not on the page.

```mermaid
flowchart TB
    body["body · bg-base-100"] --> main["main · min-h-dvh, one screen"]
    main --> hdr["header<br/>h1 + one-line intro + 'How it works ↗' (repo link)"]
    main --> drop["label#drop-zone.drop-zone<br/>(contains input#save-input)<br/>tall → .is-compact row once a save is loaded"]
    main --> error["div#error.alert<br/>hidden until a bad file"]
    main --> results["section#results<br/>hidden · filled by main.ts"]
    main --> footer["footer · mt-auto<br/>'Where is my save file?' details + licence line"]
    results -.-> generated["summaryHeader (+ tip)<br/>3 × characterCard"]
```

## Build and deploy (UML deployment view)

The browser never loads Tailwind or daisyUI. They run once at build time and produce a single static `app.css`, so the page needs no CDN and the CSP can stay at `'self'`.

```mermaid
flowchart TB
    subgraph repo["GitHub repo (SHA-256)"]
        src["src/*.ts<br/>src/app.css<br/>index.html"]
        tests["tests/*.test.ts"]
    end
    subgraph ci["GitHub Actions · pages.yml"]
        clone["git clone<br/>(actions/checkout can't<br/>fetch SHA-256 repos)"] --> npmci["npm ci"]
        npmci --> test["npm run check<br/>tsc --noEmit · eslint · node --test"]
        test --> build["npm run build<br/>tailwindcss → dist/app.css<br/>tsc → dist/src/*.js<br/>scripts/build.ts → minify dist/src/*.js (esbuild)<br/>and dist/index.html (html-minifier-terser)"]
        build --> upload["upload-pages-artifact<br/>(dist/)"]
        upload --> deploy["deploy job: deploy-pages<br/>(separate job, needs: build)"]
    end
    subgraph pages["GitHub Pages"]
        site["index.html · app.css · src/*.js"]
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

A type error, lint error or failing unit test stops the workflow before `deploy`, so a broken parser can't go live.
