# Data model

All values passed between modules are plain objects with `readonly` TypeScript types. There are no classes with behaviour except `SaveFormatError`. Fixed-length "one per dress slot" arrays are typed `PerSlot<T>` (a three-element tuple), slot indices are `DressSlot` (`0 | 1 | 2`), and bytes that passed `requireSlotSave` are branded `SlotSave`.

## Types (UML class diagram)

```mermaid
classDiagram
    direction TB

    class SaveLayout {
        <<save-format.ts · frozen>>
        size = 9434752
        magic = "RESD"
        magicOffset = 0x10
        areaOffset = 0x28
        storyFlagsOffset = 0x42780
    }

    class Character {
        <<save-format.ts · CHARACTERS[]>>
        id : "cloud" | "tifa" | "aerith"
        name : string
        column : 0 | 1 | 2
        decidedBy : string
        choiceFlags? : number[3]
        choiceLabels? : string[3]
        dresses : Dress[3]
    }

    class Dress {
        label : "Dress 1" | "Dress 2" | "Dress 3"
        look : string
        hint : string
    }

    class CharacterReport {
        <<dress-report.ts>>
        ...all Character fields
        owned : boolean[3]
        ownedCount : 0..3
        upcomingSlot : 0 | 1 | 2 | null
        upcoming : Upcoming
    }

    class DressReport {
        <<dress-report.ts · buildDressReport()>>
        chapter : number
        characters : CharacterReport[3]
        ownedTotal : 0..9
    }

    class MissingDress {
        <<dress-report.ts · missingDresses()>>
        character : string
        dress : Dress
    }

    class FileInfo {
        <<view.ts · built in main.ts>>
        name : string
        modifiedText : string
    }

    class Upcoming {
        <<enumeration>>
        new
        owned
        undecided
        in-chapter
    }

    class SaveFormatError {
        <<Error>>
        message : string
    }

    Character "1" *-- "3" Dress
    CharacterReport --|> Character : spreads
    DressReport "1" *-- "3" CharacterReport
    CharacterReport ..> Upcoming
    MissingDress --> Dress
    DressReport ..> MissingDress : missingDresses()
```

`FileInfo` is built in `main.ts`, which is the only place that formats dates, so `view.ts` stays independent of the clock and locale. `view.ts` receives finished strings.

## Example (UML object diagram)

The report produced from the author's save on 2026-12-04 (Chapter 9, 6 of 9 dresses):

```mermaid
classDiagram
    direction LR
    class report["report : DressReport"] {
        chapter = 9
        ownedTotal = 6
    }
    class cloud["cloud : CharacterReport"] {
        owned = [false, true, true]
        ownedCount = 2
        upcoming = "in-chapter"
    }
    class tifa["tifa : CharacterReport"] {
        owned = [true, false, true]
        ownedCount = 2
        upcomingSlot = 2
        upcoming = "owned"
    }
    class aerith["aerith : CharacterReport"] {
        owned = [false, true, true]
        ownedCount = 2
        upcomingSlot = 1
        upcoming = "owned"
    }
    report *-- cloud
    report *-- tifa
    report *-- aerith
```

`missingDresses(report)` for that save gives Cloud Dress 1, Tifa Dress 2 and Aerith Dress 1.
