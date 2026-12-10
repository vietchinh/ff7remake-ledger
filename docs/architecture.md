# Architecture

> **Spoiler warning:** covers the whole game.

## Modules (UML component diagram)

TypeScript modules in `src/`, in three layers: `core/` (the save reader, the spoiler gate and the DOM helpers every feature shares), `features/<name>/` (one folder per tab) and `app/` (the page shell). `tsc` compiles each to a plain ES module in `dist/src/` (`app/main.ts` → `app/main.js`), which the browser loads directly (`<script type="module" src="src/app/main.js">`); there is no bundler. `+` is exported, `-` is private to the module. Mermaid can't show braces in members, so options objects are written flat: `renderReport(report, layout)` is `renderReport(report, { layout })`.

```mermaid
classDiagram
    direction LR

    class index_html["index.html"] {
        <<page>>
        drop-zone, save-input
        error / error-text
        save-bar : save-summary + refresh-controls (Refresh, auto-refresh every 30 s; only with a file handle)
        tab-list : empty nav, filled by main.ts
        spoiler-scope : Show What I've seen / What I missed / Everything
        layout-group : Mosaic / Timeline
        results : the active tab
        CSP: script-src 'self', connect-src 'none'
    }

    class main_ts["app/main.ts"] {
        <<entry point · side effects>>
        -ui : page element refs
        -loaded : SlotSave + FileInfo + chapter + lastModified + reread, or null
        -tabLinks : one link per tab, built once
        -render(focus) void : summary, offered tabs, content
        -showTabLinks(shown, active) void : nav holds only offered tabs
        -loadSave(source, focus) Promise~void~
        -openSource(pending, focus) Promise~void~ : picked, dropped or reread save
        -rereadSave(reread, unlessModifiedAt) : none when unchanged
        -refresh(onlyIfChanged) Promise~void~ : Refresh button, 30 s timer
        -showRefreshState(idle, busy or done) void : arrow, daisyUI spinner, check
        -setAutoRefresh(isOn) void : checks at once, then every 30 s
        -wireDropZone() void
        -setThemeAttribute(name) void : html data-theme
        -chooseTheme(choice) void : attribute + storage
        -wireRadios(radios, checked, onChange) void : theme, spoiler scope, layout
    }

    class tabs_ts["app/tabs.ts"] {
        <<pure · detached nodes>>
        -TAB_ROUTES : route → label, shown, content
        +Tab, TABS
        +shownTabs(save, scope) Tab[] : the tabs the nav offers
        +tabFromHash(hash, shown) Tab : hidden or unknown → playlog
        +tabLink(tab) a : nav link
        +Settings : spoilerScope, layout
        +saveSummary(file, chapter) Node[]
        +renderTab(tab, save, settings) Node[] : builds the gate once
        -unsupportedSaveNotice() : no chapter → same notice on every tab
    }

    class file_info["app/file-info.ts"] {
        <<pure>>
        +FileInfo, SAVED_TIME_FORMAT
        +describeFile(file, dateFormat) FileInfo
    }

    class save_source["app/save-source.ts"] {
        <<browser file API>>
        +SaveSource : file + reread or null
        +canReread : showOpenFilePicker exists (Chromium)
        +pickSave() SaveSource or none : the browser's picker, a file handle
        +droppedSave(dataTransfer) SaveSource or none : handle if the browser gives one
    }

    class preferences["app/preferences.ts"] {
        <<pure · storage passed in>>
        +readPreference(storage, "theme" or "spoilerScope") string or null
        +storePreference(storage, preference, value) boolean
        +parseSpoilerScope(value) SpoilerScope : default "seen"
        +ThemeChoice, ThemeName
        +resolveTheme(stored, prefersDark) ResolvedTheme
        +themeAttribute(choice) ThemeName or null
    }

    class core["core/"] {
        <<pure>>
        save-format.ts : SAVE_LAYOUT, CHAPTER_NUMBERS, ChapterNumber
        save-format.ts : PROGRESS_FLAGS, SEEN_DRESS_FIRST_FLAG, DRESS_CHAPTER
        save.ts : requireSlotSave, SlotSave, storyFlags, uint32At
        save.ts : seenDressFlag(column, slot)
        save.ts : currentChapter (the one definition), chapterLabel
        save.ts : isIntermissionSave, isGameCleared, SaveFormatError
        dom.ts : el, icon(name, className)
    }

    class gate["core/spoiler-gate.ts"] {
        <<pure>>
        +SpoilerScope : "seen" | "missed" | "all"
        +SpoilerGate : scope, lastChapter, cleared
        +ItemChapter : ChapterNumber | "intermission" | "unknown"
        +spoilerGate(currentChapter, scope, cleared) SpoilerGate
        +isShown(gate, chapter + seen + requiresClear) boolean
        +chapterShown(gate, chapter) boolean : null cap = 0
        +clearShown(gate, requiresClear) boolean
        +shownItems(gate, items, gated) items
        +shownText(gate, text) string
    }

    class playlog["features/playlog/"] {
        report.ts : buildPlayLogReport(save, gate), shownAreas
        view.ts : renderReport(report), renderEmptyState()
        catalogue.ts : PLAYLOG_LAYOUT, ROW_GATES, small catalogues
        enemy-names.ts : enemyIntelEntry(key)
        data/*.ts : generated catalogues, hints
    }

    class choices["features/choices/"] {
        report.ts : buildChoiceReport(save, gate), buildFullMap(), consequenceShown
        planner.ts : matchingRule, planAll
        mosaic.ts : tileOrderClasses, neighbourIndex
        view.ts : renderReport(report, layout), renderEmptyState()
        catalogue.ts : CATEGORIES, CHAPTERS, CHAPTER_14_VISITOR
    }

    class dresses["features/dresses/"] {
        report.ts : buildDressReport(save, gate), dressesShown(save, gate)
        view.ts : renderReport(report), renderEmptyState()
        catalogue.ts : CHARACTERS, dress and choice flags
    }

    class app_css["app.css (built)"] {
        <<Tailwind 4 + daisyUI 5>>
        mako-light / mako-dark (Material 3)
    }

    index_html ..> main_ts : loads module
    index_html ..> app_css : stylesheet
    main_ts ..> tabs_ts : shownTabs, tabFromHash, tabLink, renderTab, saveSummary
    main_ts ..> file_info : describeFile
    main_ts ..> save_source : canReread, pickSave, droppedSave
    main_ts ..> preferences : readPreference, storePreference, resolveTheme, parseSpoilerScope
    main_ts ..> core : requireSlotSave, chapterLabel
    tabs_ts ..> core : currentChapter, isGameCleared
    tabs_ts ..> gate : spoilerGate(currentChapter, scope, cleared)
    preferences ..> gate : SpoilerScope
    tabs_ts ..> playlog : save, gate
    tabs_ts ..> choices : save, gate
    tabs_ts ..> dresses : save, gate
    playlog ..> core
    choices ..> core
    dresses ..> core
    playlog ..> gate : shownItems
    choices ..> gate : isShown
    dresses ..> gate : isShown, shownItems
```

The features never import each other or `app/`; what two features read (the dress flags and their chapter, the current chapter, the spoiler gate) lives in `core/`. The spoiler gate is built in one place, `app/tabs.ts`, once per render, from `currentChapter(save)`, whether the game is cleared and the reader's scope, and passed to every report builder as a value; each report decides only which of its items count as seen (and which need a clear). Views get only report data: they never see the scope or the save. The Play Log links to the other tabs with plain `href`s (`#/outfits`, `#/choices`), which `tabFromHash` turns into a tab. The nav is filled from the route table: each entry has its label, whether it shows for the save and gate (the Outfits tab asks `dressesShown`), and its content; a hidden tab's link is not in the DOM, and its route falls back to the Play Log. Adding a tab means one entry in `TAB_ROUTES`.

### Layering rules

| Module | May | Must not |
|---|---|---|
| `core/save-format.ts`, each feature's `catalogue.ts` and `data/` | export frozen constants (the Choices rule tests are tiny pure functions) | read bytes or touch the page |
| `core/save.ts`, `core/spoiler-gate.ts`, each feature's `report.ts`, `choices/planner.ts`, `choices/mosaic.ts`, `app/file-info.ts`, `app/preferences.ts` | read bytes, flags or file metadata and return new plain values | touch `document`, `window`, time, or the file API; have a chapter cap or "show missed" rule of their own (that is the gate's) |
| `core/dom.ts`, each feature's `view.ts`, `app/tabs.ts` | create detached nodes with `document.createElement`; the Choices mosaic also adds listeners that change only its own nodes | read or change the rest of the live page, or parse bytes |
| `app/save-source.ts` | ask the browser for a file or a file handle (picker, drop) | parse bytes or touch the page |
| `app/main.ts` | handle events, read files, follow the hash, put nodes into the page, format dates, set `<html data-theme>` and hand `localStorage` to `preferences.ts` | contain spoiler, save-format or rendering rules |

`main.ts` validates a file once, when it is loaded (`requireSlotSave`), before it replaces what is shown, and keeps the proven `SlotSave` in memory for every tab. The report functions take that `SlotSave` (the branded type is the proof), so they never re-check the bytes and never throw a format error.

The tests build synthetic saves in memory (`tests/fixtures/slot-save.ts`), use a carved real save (`tests/fixtures/real-save.json`) and render through a tiny `document` shim (`tests/fixtures/dom-shim.ts`), so the spoiler rules are checked on the words a player would read, without a browser or mocks.

### Toolchain

| Step | Tool | What it enforces |
|---|---|---|
| `npm run typecheck` | `tsc --noEmit` with `tsconfig.json` | `strict` plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noPropertyAccessFromIndexSignature` and friends, over `src/`, `tests/` and `scripts/`. `erasableSyntaxOnly` keeps every file runnable by Node's type stripping. |
| `npm run lint` | ESLint (`eslint.config.js`), zero warnings | typescript-eslint `strictTypeChecked` + `stylisticTypeChecked`, unicorn `recommended`, `@eslint/js` recommended, plus `eqeqeq`, `complexity` ≤ 10, `max-depth` 3, `max-params` 3, exhaustive `switch`, type-only imports, no floating promises, no inline config. Every rule turned off says why in the config. |
| `npm test` | `node --test "tests/**/*.test.ts"` | Runs the `.ts` tests directly (Node ≥ 22.18 strips the types; the quoted glob is what Node 24 needs). |
| `npm run build` | Tailwind CLI, `tsc -p tsconfig.build.json`, `scripts/build.ts` | Empties `dist/` first (`npm run clean`), so no file from an older build ships. `src/**/*.ts` → `dist/src/**/*.js` (imports are written with `.ts` and rewritten to `.js`). The build config has no Node types, so browser code can't use a Node API. |
| (in `npm run build`) | esbuild, html-minifier-terser (`scripts/build.ts`) | Minifies each emitted module on its own (no bundling: same file names, imports and CSP) and `index.html`, and fails if `dist/` holds any `.ts`. |

`npm run check` runs typecheck, lint and test; CI runs it before the build.

## HTML skeleton (`index.html`)

`index.html` is static. At runtime only the error alert, the save summary, the nav's links (the tabs offered, and the current one's fill and check), the checked theme and spoiler-scope options, the layout group's visibility and the results section change, and the drop zone gets the `is-compact` / `is-dragging` classes.

```mermaid
flowchart TB
    body["body"] --> main["main"]
    main --> hdr["header<br/>h1 FF7Remake Ledger + intro + 'How it works ↗' (repo link)"]
    main --> drop["label drop-zone<br/>(contains input save-input)<br/>tall → is-compact row once a save is loaded"]
    main --> error["div error (alert)<br/>hidden until a bad file"]
    main --> summary["div save-summary<br/>file name · saved time, chapter badge"]
    main --> tabrow["tabs row"]
    tabrow --> tabs["nav: div tab-list, filled by main.ts<br/>with the tabs app/tabs.ts offers (links #/playlog #/choices,<br/>#/outfits only where it shows)<br/>the current one filled and checked"]
    tabrow --> scope["Show: What I've seen · What I missed · Everything<br/>(radio group, the selected one filled and checked)<br/>+ hint 'Everything includes spoilers'"]
    main --> controls["Display options<br/>View: Mosaic / Timeline (Choices only)"]
    main --> results["section results<br/>filled by main.ts"]
    main --> footer["footer<br/>'Where is my save file?' + disclaimer"]
    results -.-> generated["renderTab(tab, save, settings):<br/>Play Log rows, Choices map, outfit cards<br/>under the spoiler gate, the tab's empty state,<br/>or the notice for a save with no chapter"]
```

## Build and deploy (UML deployment view)

The browser never loads Tailwind, daisyUI or TypeScript. They run once at build time and produce a single static `app.css` and plain `.js` modules, so the page needs no CDN and the CSP can stay at `'self'`. The catalogues ship as ES modules because the CSP also blocks `fetch`.

```mermaid
flowchart TB
    subgraph repo["GitHub repo (SHA-256)"]
        src["src/**/*.ts, src/app.css<br/>index.html"]
        tests["tests/**/*.test.ts"]
    end
    subgraph ci["GitHub Actions · pages.yml"]
        clone["git clone, then check out $GITHUB_SHA"] --> npmci["npm ci"]
        npmci --> test["npm run check<br/>tsc --noEmit · eslint · node --test"]
        test --> build["npm run build<br/>clean dist/<br/>tailwindcss → dist/app.css<br/>tsc -p tsconfig.build.json → dist/src/**/*.js<br/>scripts/build.ts → minify each module (esbuild)<br/>and dist/index.html (html-minifier-terser)"]
        build --> upload["upload-pages-artifact<br/>(dist/)"]
        upload --> deploy["deploy-pages<br/>(separate job, the only one with pages: write)"]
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
