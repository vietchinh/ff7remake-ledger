# Developer documentation

> **Spoiler warning:** these documents name chapters, scenes, odd jobs and outcomes from the whole game, including the Chapter 14 night visit and how it is decided.

How the page is put together, from the `.sav` file a user drops in to the HTML they see.

| Document | What it covers | UML used |
|---|---|---|
| [architecture.md](architecture.md) | Modules and the rules between them, the HTML skeleton, the build and deploy pipeline | Component (class) diagram, deployment flowchart |
| [data-flow.md](data-flow.md) | From dropping a file to the results, the List / Timeline switch and the "chapters ahead" switch; the spoiler gate; the Chapter 14 rule and replay planner | Sequence diagram, activity diagrams |
| [data-model.md](data-model.md) | The shapes passed between modules: catalogue entries, the report, the Chapter 14 explanation | Class diagram, object diagram |
| [save-format.md](save-format.md) | Where the story flags live in the save, which bits the catalogue reads, how they were checked | Bit layout tables |

The diagrams are [Mermaid](https://mermaid.js.org/), which GitHub renders inline.

## The short version

```mermaid
flowchart LR
    file[/".sav file<br/>(9 434 752 bytes)"/] --> main["main.js<br/>read file, events"]
    main -- "Uint8Array, showAll" --> report["choice-report.js<br/>bytes → ChoiceReport<br/>(spoiler rules)"]
    catalogue[("data/catalogue.js<br/>choices, tasks,<br/>Chapter 14 rule")] -.-> report
    format[("save-format.js<br/>layout + progress bits")] -.-> report
    planner["chapter14-planner.js<br/>rule + replay plans"] -.-> report
    report -- "ChoiceReport" --> view["view.js<br/>report → DOM nodes<br/>(List or Timeline)"]
    view -- "Node[]" --> main
    main --> page["results section in index.html"]
```

1. **`main.js`** is the only module that touches the page, events or the file. It reads the file into memory, checks it is a slot save, and keeps the bytes so the two switches can redraw without reading the file again.
2. **`choice-report.js`** is pure. It reads the story flags, decides which chapters and entries the save has reached (the spoiler rules), and returns a plain object. With the "chapters ahead" switch on it also lists unreached entries, unmarked.
3. **`chapter14-planner.js`** is pure. It applies the game's Chapter 14 visitor rule to a state and, after the ending, plans the fewest Chapter Select replays for each visitor.
4. **`view.js`** turns the report into detached DOM nodes, in the List or Timeline layout, and never touches the live page.
5. **`main.js`** puts those nodes into the results section.
