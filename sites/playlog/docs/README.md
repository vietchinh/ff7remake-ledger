# Developer documentation

How the page is put together, from the `.sav` file a user drops in to the Play Log they see.

| Document | What it covers | UML used |
|---|---|---|
| [architecture.md](architecture.md) | Modules and the rules between them, the HTML skeleton, the build and deploy pipeline | Component diagram, deployment flowchart |
| [data-flow.md](data-flow.md) | What happens from the moment a file is dropped until the rows appear | Sequence diagram, activity diagram, render tree |
| [data-model.md](data-model.md) | The shapes passed between modules: catalogues, report, rows, items, view input | Class diagram, object diagram |
| [save-format.md](save-format.md) | Which offsets and bits of the save the report reads | Offset and bit tables |

The diagrams are [Mermaid](https://mermaid.js.org/), which GitHub renders inline.

## The short version

```mermaid
flowchart LR
    file[/".sav file<br/>(9 434 752 bytes)"/] --> main["main.ts<br/>read file"]
    main -- "Uint8Array" --> report["playlog-report.ts<br/>bytes → report"]
    catalogue[("save-format.ts · data/*.ts · hints.ts<br/>layout + catalogues")] -.-> report
    report -- "PlayLogReport" --> view["view.ts<br/>report → DOM nodes"]
    view -- "Node[]" --> main
    main --> page["#results in index.html"]
```

1. **`main.ts`** is the only module that touches the page, events or the file. It reads the file into memory and passes the bytes on.
2. **`playlog-report.ts`** is pure. It validates the bytes, reads story flags, the inventory, the learned-skill list and the enemy records, and returns 15 Play Log rows as plain objects.
3. **`view.ts`** turns that object into detached DOM nodes and never touches the live page.
4. **`main.ts`** puts those nodes into `#results`.
