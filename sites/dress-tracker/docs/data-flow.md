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
    participant Report as dress-report.ts
    participant Format as save-format.ts
    participant View as view.ts
    participant Results as Results section<br/>(results in index.html)

    User->>DZ: drop file / choose file
    DZ->>Main: "drop" or "change" event → handleFile(file)
    Main->>File: file.arrayBuffer()
    File-->>Main: ArrayBuffer (9 434 752 bytes, in memory only)
    Main->>Report: buildDressReport(new Uint8Array(buffer))
    Report->>Format: read SAVE_LAYOUT, CHARACTERS, flag numbers
    Report->>Report: requireSlotSave(bytes)
    alt wrong size or no "RESD" magic
        Report-->>Main: throw SaveFormatError
        Main->>Results: showError(message) → #error visible, #results hidden
    else valid slot save
        loop for each of Cloud, Tifa, Aerith
            Report->>Report: ownedDressSlots(bytes, column)<br/>3 × isStoryFlagSet(150 + 3·slot + column)
            Report->>Report: selectedChoice(bytes, choiceFlags)<br/>upcomingOutcome(owned, slot)
        end
        Report-->>Main: DressReport (plain object)
        Main->>View: renderReport(report, {name, modifiedText})
        View->>Report: missingDresses(report)
        Report-->>View: MissingDress[]
        View-->>Main: Node[] (detached DOM)
        Main->>DZ: add .is-compact (shrink to one row)
        Main->>Results: showReport(nodes)<br/>replaceChildren(...nodes), hidden = false, focus()
        Results-->>User: cards, progress rings, badges
    end
```

The bytes only exist as a local `Uint8Array` inside `handleFile`. Nothing keeps a reference to them after rendering, and the CSP (`connect-src 'none'`) means they can't be sent anywhere.

## 2. Decoding the bytes (UML activity diagram)

Inside `buildDressReport`. Every step is a pure function of `bytes`.

```mermaid
flowchart TB
    start(["bytes: Uint8Array"]) --> size{"length === 9 434 752<br/>and bytes[0x10..0x13] === 'RESD'?"}
    size -- no --> err(["throw SaveFormatError"])
    size -- yes --> chapter["chapter = currentChapter(bytes):<br/>chapter-started flag 800–817, else bytes[0x28] + 1"]
    chapter --> each["for each character in CHARACTERS<br/>(Cloud column 0, Tifa 1, Aerith 2)"]
    each --> owned["owned[slot] = isStoryFlagSet(150 + 3·slot + column)<br/>for slot 0, 1, 2"]
    owned --> hasChoice{"character has choiceFlags?"}
    hasChoice -- "no (Cloud)" --> inch["upcoming = 'in-chapter'"]
    hasChoice -- "yes (Tifa, Aerith)" --> pick["upcomingSlot = index of the ONE set flag<br/>(null if none or several)"]
    pick --> outcome{"upcomingSlot?"}
    outcome -- null --> und["upcoming = 'undecided'"]
    outcome -- "already owned" --> own["upcoming = 'owned'"]
    outcome -- "not owned" --> new["upcoming = 'new'"]
    inch --> collect
    und --> collect
    own --> collect
    new --> collect["CharacterReport"]
    collect --> total["ownedTotal = sum of ownedCount"]
    total --> done(["DressReport"])
```

### How a story flag is read

```
isStoryFlagSet(bytes, n) = (bytes[0x42780 + (n >> 3)] >> (n & 7)) & 1
```

Example: Tifa's dress 2 is `stfSeeChangeCloth_04` = flag `150 + 3·1 + 1 = 154`.
It is byte `0x42780 + 19 = 0x42793`, bit `2`.

## 3. Report to HTML (render tree)

`renderReport` returns two top-level nodes: the summary and the grid of three character cards. Each box is one small function in `view.ts`, and the daisyUI classes it uses are in brackets.

```mermaid
flowchart TB
    rr["renderReport(report, file) → Node[]"] --> sh["summaryHeader<br/>[badge]"]
    sh --> tip["summaryTip(missingDresses(report).length)<br/>tip, or 'all nine obtained'"]
    rr --> grid["div.grid md:grid-cols-3"]
    grid --> cc["characterCard × 3<br/>[card]"]
    cc --> pr["progressRing<br/>[radial-progress] --value via CSSOM"]
    cc --> ul["ul [list]"]
    ul --> dr["dressRow × 3<br/>[list-row] · hint only when missing"]
    dr --> dsi["dressStatusIcon → icon('check' | 'pending')"]
    cc --> trf["thisRunFooter<br/>upcomingDescription + [badge-soft] New / Already owned"]
```

Why the progress ring uses `style.setProperty("--value", …)` and not an inline `style="…"` attribute: the CSP has `style-src 'self'`, which blocks style attributes in markup but allows changes made through the CSSOM from a trusted script.
