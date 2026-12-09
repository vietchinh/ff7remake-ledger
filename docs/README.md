# Developer documentation

> **Spoiler warning:** these documents name chapters, scenes, odd jobs, outfits and outcomes from the whole game, including the Chapter 14 night visit and how it is decided.

How the app is put together, from the `.sav` file a user drops in to the HTML they see.

| Document | What it covers | UML used |
|---|---|---|
| [architecture.md](architecture.md) | The core / features / app layers and the rules between them, the HTML skeleton, the build and deploy pipeline | Component (class) diagram, deployment flowchart |
| [data-flow.md](data-flow.md) | From dropping a file to the results; tabs, layouts and the spoiler switch; each feature's save-to-report pipeline (the Choices spoiler gate and the Chapter 14 planner included); the render trees | Sequence diagram, activity diagrams |
| [data-model.md](data-model.md) | The shapes passed between modules: the core types, each feature's catalogue and report | Class diagrams, object diagrams |
| [save-format.md](save-format.md) | Where everything lives in the save, which bits and offsets each tab reads, the area-byte correction, how it was checked | Bit layout tables |

The diagrams are [Mermaid](https://mermaid.js.org/), which GitHub renders inline.

## Start here

1. Read "The short version" below, then [architecture.md](architecture.md) for the layers and their rules.
2. In the code, follow one load: `index.html` → `src/app/main.ts` (events, the file) → `src/app/tabs.ts` (the route table) → one feature's `report.ts` (save to plain values) and `view.ts` (values to nodes). `src/core/save.ts` is what every report reads the save through.
3. Each feature folder has the same three parts: `catalogue.ts` (frozen data: flags, names, hints), `report.ts` and `view.ts`. The Play Log adds generated tables in `data/`; Choices adds `planner.ts`.
4. Keep [save-format.md](save-format.md) open for any offset or flag number.

### Words the code uses

| Word | Means |
|---|---|
| dress / Outfits | The same thing. The tab and its route are "Outfits" (`#/outfits`) so the tab name gives nothing away; the folder `features/dresses/`, its types and the report text say "dress". |
| reached | Choices: a chapter (its visited flag, or the game cleared) or a scene (its flags) the save has got to. Only reached things are shown unless the spoiler switch is on. |
| row / item | Play Log: a row is one line of the in-game Play Log (`done/total`); its items are what it counts. |
| entry | Choices: one catalogued question (`choice`) or odd job (`task`) inside a chapter. |
| area byte vs chapter-started flag | Byte `0x28` follows where the save was made; the chapter being played comes from flags 800–817, with the byte only as a fallback ([save-format.md](save-format.md)). |
| List / dropdowns | The Choices layout the page labels "List" is `"dropdowns"` in code; the other is `"timeline"`. |

## The short version

```mermaid
flowchart LR
    file[/".sav file<br/>(9 434 752 bytes)"/] --> main["app/main.ts<br/>read file, events, hash"]
    main -- "Uint8Array" --> core["core/save.ts<br/>requireSlotSave<br/>(size, RESD, version 7)"]
    core -- "SlotSave" --> main
    main -- "tab, save, settings" --> tabs["app/tabs.ts<br/>renderTab (route table)"]
    tabs --> pl["features/playlog<br/>report → view"]
    tabs --> ch["features/choices<br/>report → view<br/>(spoiler rules)"]
    tabs --> dr["features/dresses<br/>report → view"]
    pl & ch & dr -. "story flags, dress flags, chapter" .-> core
    tabs -- "Node[]" --> main
    main --> page["results section in index.html"]
```

1. **`app/main.ts`** is the only module that touches the page, events, the hash or the file. It reads the file into memory, checks it is a slot save, and keeps the proven `SlotSave` so tabs and switches can redraw without reading the file again. One `render()` redraws the summary, the tab marks and the content after any change.
2. **`core/`** holds what the features share: reading the save (validation, story flags, the dress flags, the chapter being played, the game-cleared flag) and the `el()` / `icon()` DOM helpers.
3. **`features/<name>/report.ts`** is pure: a `SlotSave` in, a plain report out. The Choices report applies the spoiler rules; with the switch on it also lists unreached entries, unmarked.
4. **`features/<name>/view.ts`** turns a report into detached DOM nodes and never touches the live page.
5. **`app/tabs.ts`** picks the tab from the hash and looks up its content function in a route table (the feature's report and view, or its empty state); **`app/main.ts`** puts the nodes into the results section.
