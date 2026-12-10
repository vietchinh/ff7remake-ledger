# Developer documentation

> **Spoiler warning:** covers the whole game.

How the app is put together, from the `.sav` file a user drops in to the HTML they see.

| Document | What it covers | UML used |
|---|---|---|
| [architecture.md](architecture.md) | The core / features / app layers and the rules between them, the HTML skeleton, the build and deploy pipeline | Component (class) diagram, deployment flowchart |
| [data-flow.md](data-flow.md) | From dropping a file to the results; tabs, layouts and the spoiler scope; the shared spoiler gate; each feature's save-to-report pipeline (the Chapter 14 planner included); the render trees | Sequence diagram, activity diagrams |
| [data-model.md](data-model.md) | The shapes passed between modules: the core types (the spoiler gate included), each feature's catalogue and report | Class diagrams, object diagrams |
| [save-format.md](save-format.md) | Where everything lives in the save, which bits and offsets each tab reads, the area-byte correction, how it was checked | Bit layout tables |

The diagrams are [Mermaid](https://mermaid.js.org/), which GitHub renders inline.

## Start here

1. Read "The short version" below, then [architecture.md](architecture.md) for the layers and their rules.
2. In the code, follow one load: `index.html` → `src/app/main.ts` (events, the file) → `src/app/tabs.ts` (the route table; it builds the spoiler gate) → one feature's `report.ts` (save and gate to plain values) and `view.ts` (values to nodes). `src/core/save.ts` is what every report reads the save through; `src/core/spoiler-gate.ts` is what every report asks what it may show.
3. Each feature folder has the same three parts: `catalogue.ts` (frozen data: flags, names, hints), `report.ts` and `view.ts`. The Play Log adds generated tables in `data/`; Choices adds `planner.ts`.
4. Keep [save-format.md](save-format.md) open for any offset or flag number.

### Words the code uses

| Word | Means |
|---|---|
| dress / Outfits | The same thing. The tab and its route are "Outfits" (`#/outfits`); the folder `features/dresses/`, its types and the report text say "dress". The nav offers the tab only where it has a card to show (or under "all"). |
| current chapter | The chapter being played: its chapter-started flag (800 + n − 1), else the area byte. One definition, `currentChapter` in core, also after the ending (a Chapter Select replay of Chapter 3 is Chapter 3). |
| spoiler scope / gate | The reader's "Show" level, `SpoilerScope = "seen" \| "missed" \| "all"`. `app/tabs.ts` turns it, the current chapter and whether the game is cleared into a `SpoilerGate` once per render; `isShown(gate, {chapter, seen, requiresClear})` says whether an item shows; a shown item that isn't seen is marked as missed. Views never see the scope. |
| requires a clear | Content only a cleared game can have (Hard mode, the post-game simulator courses, Chapter Select hints): under "seen" and "missed" it also needs the game-cleared flag; the chapter cap still applies. |
| seen / missed | What each feature decides for its items: a choice whose scene was played, a finished odd job, a done Play Log item (an enemy once its intel is collected), an owned dress. Missed is not seen, in a chapter the gate shows; only "missed" and "all" show it, marked. |
| first chapter | Where a Play Log item first appears (`ItemChapter`: a chapter number, or `"intermission"` / `"unknown"`, which only "all" shows). |
| row / item | Play Log: a row is one line of the in-game Play Log (`done/total`); its items are what it counts. |
| entry | Choices: one catalogued question (`choice`) or odd job (`task`) inside a chapter. |
| area byte vs chapter-started flag | Byte `0x28` follows where the save was made; the chapter being played comes from flags 800–817, with the byte only as a fallback ([save-format.md](save-format.md)). |
| Mosaic / Timeline | The two Choices layouts, `"mosaic"` (the default: a tile per chapter, its details in the row underneath) and `"timeline"`. A restored old `"dropdowns"` value reads as the mosaic. |

## The short version

```mermaid
flowchart LR
    file[/".sav file<br/>(9 434 752 bytes)"/] --> main["app/main.ts<br/>read file, events, hash"]
    main -- "Uint8Array" --> core["core/save.ts<br/>requireSlotSave<br/>(size, RESD, version 7)"]
    core -- "SlotSave" --> main
    main -- "hash, save, settings" --> tabs["app/tabs.ts<br/>shownTabs · renderTab (route table)<br/>builds the spoiler gate"]
    tabs -- "currentChapter, scope, cleared" --> gate["core/spoiler-gate.ts<br/>spoilerGate · isShown"]
    tabs -- "save, gate" --> pl["features/playlog<br/>report → view"]
    tabs -- "save, gate" --> ch["features/choices<br/>report → view"]
    tabs -- "save, gate" --> dr["features/dresses<br/>report → view"]
    pl & ch & dr -. "story flags, dress flags" .-> core
    pl & ch & dr -. "isShown(gate, item)" .-> gate
    tabs -- "Node[]" --> main
    main --> page["results section in index.html"]
```

1. **`app/main.ts`** is the only module that touches the page, events, the hash or the file. It reads the file into memory, checks it is a slot save, and keeps the proven `SlotSave` so tabs and controls can redraw without reading the file again. One `render()` redraws the summary, the nav (only the tabs offered, the current one marked) and the content after any change; the theme and the spoiler scope are remembered in `localStorage`.
2. **`core/`** holds what the features share: reading the save (validation, story flags, the dress flags, the current chapter, the game-cleared flag), the spoiler gate, and the `el()` / `icon()` DOM helpers.
3. **`features/<name>/report.ts`** is pure: a `SlotSave` and a `SpoilerGate` in, a plain report out. Each report decides only what counts as *seen* for its items and asks the gate which ones show; the game's own totals stay whatever is shown.
4. **`features/<name>/view.ts`** turns a report into detached DOM nodes and never touches the live page.
5. **`app/tabs.ts`** says which tabs the nav offers, picks the tab from the hash (a hidden or unknown one falls back to the Play Log) and looks up its content function in a route table (the feature's report and view, its empty state, or one notice for a save with no main-game chapter); **`app/main.ts`** puts the nodes into the results section.
