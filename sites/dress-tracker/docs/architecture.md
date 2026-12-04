# Architecture

## Modules (UML component diagram)

Four ES modules, loaded by the browser directly (`<script type="module" src="src/main.js">`), no bundler.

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
        +dressName(dress) string
        -summaryHeader(report, file) Node
        -summaryTip(missingCount) Node
        -characterCard(character) Node
        -dressRow(dress, owned) Node
        -dressStatusIcon(owned) Node
        -thisRunFooter(character) Node
        -upcomingDescription(character) string
        -progressRing(owned, total) Node
        -icon(name, className) SVGElement
    }

    class dress_report_js["dress-report.js"] {
        <<pure functions>>
        +buildDressReport(bytes) DressReport
        +missingDresses(report) MissingDress[]
        +requireSlotSave(bytes) Uint8Array
        +isStoryFlagSet(bytes, flag) boolean
        +seenDressFlag(column, slot) number
        +ownedDressSlots(bytes, column) boolean[]
        +selectedChoice(bytes, choiceFlags) number|null
        +upcomingOutcome(owned, slot) Outcome
        +SaveFormatError
    }

    class save_format_js["save-format.js"] {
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

    index_html ..> main_js : loads module
    index_html ..> app_css : stylesheet
    main_js ..> dress_report_js : buildDressReport, SaveFormatError
    main_js ..> view_js : renderReport
    view_js ..> dress_report_js : missingDresses
    dress_report_js ..> save_format_js : layout + catalogue
```

### Layering rules

| Module | May | Must not |
|---|---|---|
| `save-format.js` | export frozen constants | import anything, or contain logic |
| `dress-report.js` | read bytes and return new plain values | touch `document`, `window`, time, or the file API |
| `view.js` | create detached nodes with `document.createElement` | read or change the live page, or parse bytes |
| `main.js` | handle events, read files, put nodes into the page | contain save-format or rendering rules |

This keeps the parts that matter testable. `tests/dress-report.test.js` builds fake saves in memory and checks the pure layer without a browser or mocks.

## HTML skeleton (`index.html`)

`index.html` is static and designed to fit one screen (checked at 1280×800, 1366×768 and 1920×1080). At runtime only `#error` and `#results` change, and `#drop-zone` gets the `.is-compact` class. Technical background lives in this repo, not on the page.

```mermaid
flowchart TB
    body["body · bg-base-100"] --> main["main · min-h-dvh, one screen"]
    main --> hdr["header<br/>h1 + one-line intro + 'How it works ↗' (repo link)"]
    main --> drop["label#drop-zone.drop-zone<br/>(contains input#save-input)<br/>tall → .is-compact row once a save is loaded"]
    main --> error["div#error.alert<br/>hidden until a bad file"]
    main --> results["section#results<br/>hidden · filled by main.js"]
    main --> footer["footer · mt-auto<br/>'Where is my save file?' details + licence line"]
    results -.-> generated["summaryHeader (+ tip)<br/>3 × characterCard"]
```

## Build and deploy (UML deployment view)

The browser never loads Tailwind or daisyUI. They run once at build time and produce a single static `app.css`, so the page needs no CDN and the CSP can stay at `'self'`.

```mermaid
flowchart TB
    subgraph repo["GitHub repo (SHA-256)"]
        src["src/*.js<br/>src/app.css<br/>index.html"]
        tests["tests/*.test.js"]
    end
    subgraph ci["GitHub Actions · pages.yml"]
        clone["git clone<br/>(actions/checkout can't<br/>fetch SHA-256 repos)"] --> npmci["npm ci"]
        npmci --> test["npm test<br/>node --test"]
        test --> build["npm run build<br/>tailwindcss → dist/app.css<br/>scripts/build.js → dist/"]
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

A failing unit test stops the workflow before `deploy`, so a broken parser can't go live.
