# Data flow: from `.sav` to HTML

## 1. Sequence (UML sequence diagram)

What happens when a user drops a save on the page or picks one with the button.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant DZ as Drop zone<br/>(drop-zone, save-input)
    participant Main as main.ts
    participant File as File API<br/>(browser)
    participant Report as playlog-report.ts
    participant Data as save-format.ts<br/>data/*.ts, hints.ts
    participant View as view.ts
    participant Results as Results section<br/>(results in index.html)

    User->>DZ: drop file / choose file
    DZ->>Main: "drop" or "change" event → handleFile(file)
    Main->>File: file.arrayBuffer()
    File-->>Main: ArrayBuffer (in memory only)
    Main->>Report: buildPlayLogReport(new Uint8Array(buffer))
    Report->>Report: requireSlotSave(bytes)
    alt wrong size, no "RESD" magic, or version ≠ 7
        Report-->>Main: throw SaveFormatError
        Main->>Results: showError(message) → #error visible, #results hidden
    else INTERmission save (no chapter-started flag, area byte ≥ 20)
        Report-->>Main: {story: "intermission", rows: []}
        Main->>View: renderReport(report, {name, modifiedText})
        View-->>Main: Node[] with intermissionNotice()
        Main->>Results: showReport(nodes)
    else main-game slot save
        Report->>Data: read SAVE_LAYOUT and the catalogues
        loop 15 rows, in the in-game order
            Report->>Report: flagRow / heldItems / enemyBookRow / enemySkillsRow<br/>(isStoryFlagSet, inventoryCounts, enemyRecord, learnedSkillIds)
        end
        Report-->>Main: PlayLogReport (plain object)
        Main->>View: renderReport(report, {name, modifiedText})
        View-->>Main: Node[] (detached DOM)
        Main->>DZ: set data-compact (shrink to one row)
        Main->>Results: showReport(nodes)<br/>replaceChildren(...nodes), hidden = false, focus()
        Results-->>User: 15 rows with done/total, progress bars, Battle Log
    end
```

Any other exception (for example a file that can't be read) is shown as "Couldn't read that file: …". The bytes only exist as a local `Uint8Array` inside `handleFile`. Nothing keeps a reference to them after rendering, and the CSP (`connect-src 'none'`) means they can't be sent anywhere.

## 2. Decoding the bytes (UML activity diagram)

Inside `buildPlayLogReport`. Every step is a pure function of `bytes` and the frozen catalogues.

```mermaid
flowchart TB
    start(["bytes: Uint8Array"]) --> size{"length === 9 434 752<br/>and bytes[0x10..0x13] === 'RESD'?"}
    size -- no --> err(["throw SaveFormatError"])
    size -- yes --> version{"uint32At(bytes, 0x20) === 7?"}
    version -- no --> err
    version -- yes --> inter{"no chapter-started flag 800–817<br/>and bytes[0x28] ≥ 20?<br/>(isIntermissionSave)"}
    inter -- yes --> ireport(["{story: 'intermission', chapterLabel: 'INTERmission', rows: []}"])
    inter -- no --> label["chapterLabel: 'Chapter ' + currentChapter(bytes):<br/>chapter-started flag 800–817, else bytes[0x28] + 1;<br/>null past Chapter 18"]
    label --> fork{{"for each of the 15 rows"}}
    fork --> flags["story-flag rows (flagRow)<br/>battle reports, Colosseum, simulator,<br/>odd jobs, weapons, 3 × dresses,<br/>Chapter 14, hard chapters<br/>done = isStoryFlagSet(bytes, item.flag)"]
    fork --> inv["inventory rows (heldItems)<br/>manuscripts, music discs<br/>count = counts.get(id), counts = inventoryCounts(bytes)<br/>read once for both rows<br/>done = count > 0"]
    fork --> enemies["enemy rows (enemyBookRow)<br/>intel collected (bit 0x01), assessed (bit 0x02)<br/>record = enemyRecord(bytes, index)<br/>+ battleLog(record), sorted by Intel number"]
    fork --> skills["enemy skills (enemySkillsRow)<br/>done = learnedSkillIds(bytes).has(id)"]
    flags --> hint["withHint: add a cross-checked hint<br/>from ITEM_HINTS by item name"]
    inv --> hint
    hint --> row["playLogRow(heading, items)<br/>done = the number of done items;<br/>manuscripts replace it with the summed count"]
    enemies --> row
    skills --> row
    row --> done(["{story: 'main', chapterLabel, rows: PlayLogRow[15]}"])
```

### How a story flag is read

```
isStoryFlagSet(bytes, n) = (bytes[0x42780 + (n >> 3)] >> (n & 7)) & 1
```

Example: Battle Intel Report 1 is flag 8101. It is byte `0x42780 + 1012 = 0x42b74`, bit `5`.

### How a uint32 is read

```
uint32At(bytes, offset) = little-endian uint32 at bytes.byteOffset + offset
```

`bytes` may be a view into a larger buffer (a test covers an unaligned `byteOffset`), so every multi-byte read goes through this one helper.

## 3. Report to HTML (render tree)

`renderReport` returns three top-level nodes: a screen-reader heading, the file line with the chapter badge, and either the INTERmission notice or the grid of rows. Each box is one small function in `view.ts`, and the daisyUI classes it uses are in brackets.

```mermaid
flowchart TB
    rr["renderReport(report, file) → Node[]"] --> h2["h2.sr-only 'Play Log from …'"]
    rr --> meta["file name + modified time<br/>[badge] chapterLabel"]
    rr --> which{"report.story"}
    which -- intermission --> notice["intermissionNotice()<br/>[alert alert-info]"]
    which -- main --> grid["div.playlog-grid<br/>playLogSections(report)"]
    grid --> plr["playLogRow(row) × 15<br/>[collapse] details"]
    grid --> bls["battleLogSection(enemy-intel items)<br/>placed after 'Enemies Assessed'"]
    plr --> rs["rowSummary(row)<br/>rowCount(done, total) · progressBar [progress] · chevron"]
    plr --> det{"rowDetails(row)"}
    det -- enemy-skills --> esd["enemySkillsDetails<br/>statusList(enemySkillItem)"]
    det -- "enemy-intel,<br/>enemies-assessed" --> med["missingEnemiesDetails<br/>missingDetails(missingList(missingEnemy → areaChips))"]
    det -- other --> itd["itemsDetails"]
    itd -- "≤ 4 items" --> sl["statusList(shortListItem)<br/>[list] · statusListItem"]
    itd -- "> 4 items" --> md["missingDetails(missingItems)<br/>noteGroup per note, or missingList(missingItem)"]
    bls --> blt["battleLogTable [table]<br/>battleLogRow × 115 → tick × 6"]
```

No node gets an inline `style` attribute or an event handler: the CSP (`style-src 'self'`, `script-src 'self'`) would block them. Layout comes from classes in the built `app.css`, and the rows open and close with native `<details>`.
