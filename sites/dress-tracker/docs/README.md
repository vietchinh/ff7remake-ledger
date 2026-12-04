# Developer documentation

How the page is put together, from the `.sav` file a user drops in to the HTML they see.

| Document | What it covers | UML used |
|---|---|---|
| [architecture.md](architecture.md) | Modules and the rules between them, the HTML skeleton, the build and deploy pipeline | Component diagram, deployment flowchart |
| [data-flow.md](data-flow.md) | What happens from the moment a file is dropped until the results appear | Sequence diagram, activity diagram |
| [data-model.md](data-model.md) | The shapes passed between modules: catalogue, report, view input | Class diagram, object diagram |
| [save-format.md](save-format.md) | Where the dress flags live in the save and how they were found | Bit layout tables |

The diagrams are [Mermaid](https://mermaid.js.org/), which GitHub renders inline.

## The short version

```mermaid
flowchart LR
    file[/".sav file<br/>(9 434 752 bytes)"/] --> main["main.js<br/>read file"]
    main -- "Uint8Array" --> report["dress-report.js<br/>bytes → report"]
    catalogue[("save-format.js<br/>layout + dress catalogue")] -.-> report
    report -- "DressReport" --> view["view.js<br/>report → DOM nodes"]
    view -- "Node[]" --> main
    main --> page["#results in index.html"]
```

1. **`main.js`** is the only module that touches the page, events or the file. It reads the file into memory and passes the bytes on.
2. **`dress-report.js`** is pure. It validates the bytes, reads nine dress flags and the two "current choice" flags, and returns a plain object.
3. **`view.js`** turns that object into detached DOM nodes and never touches the live page.
4. **`main.js`** puts those nodes into `#results`.
