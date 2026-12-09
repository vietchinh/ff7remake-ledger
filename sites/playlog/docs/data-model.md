# Data model

All values passed between modules are plain, immutable-by-convention objects. There are no classes with behaviour except `SaveFormatError`.

## Types (UML class diagram)

```mermaid
classDiagram
    direction TB

    class SaveLayout {
        <<save-format.js · frozen>>
        size = 9434752
        magic = "RESD"
        magicOffset = 0x10
        versionOffset = 0x20
        version = 7
        chapterOffset = 0x28
        firstIntermissionChapterByte = 20
        inventoryOffset = 0x34dd0
        inventoryCapacity = 0x800
        inventoryEntrySize = 0x18
        learnedSkillsOffset = 0x425f0
        learnedSkillsCapacity = 100
        storyFlagsOffset = 0x42780
        enemyRecordsOffset = 0x42f94
        enemyRecordSize = 8
    }

    class PlayLogReport {
        <<playlog-report.js · buildPlayLogReport()>>
        story : "main" | "intermission"
        chapterLabel : string | null
        rows : PlayLogRow[0 or 15]
    }

    class PlayLogRow {
        <<playLogRow()>>
        id : string
        label : string
        done : number
        total : number
        items : Item[]
    }

    class Item {
        <<abstract · every item>>
        name : string
        done : boolean
    }

    class FlagItem {
        <<flagRow()>>
        flag : number
        number? : "001".."020"
        note? : string
        mastery? : string | null
        hint? : string
    }

    class HeldItem {
        <<heldItems()>>
        id : number
        count : number
        number? : "001".."031"
        note? : string
        hint? : string
    }

    class EnemyItem {
        <<enemyBookRow()>>
        key : string
        number : number | null
        areas : string[]
        battleLog : BattleLog
    }

    class EnemySkillItem {
        <<enemySkillsRow()>>
        id : number
        description : string
        howToLearn : string
    }

    class EnemyRecord {
        <<enemyRecord()>>
        flags : uint32
        defeated : uint32
    }

    class BattleLog {
        <<battleLog(record)>>
        defeated : number
        achieved : BattleLogId[]
    }

    class BattleLogId {
        <<enumeration · BATTLE_LOG_ENTRIES order>>
        assessed
        staggered
        partCrippled
        weaknessExploited
        struckByLimitBreak
        skillLearned
    }

    class FileInfo {
        <<main.js → view.js>>
        name : string
        modifiedText : string
    }

    class SaveFormatError {
        <<Error>>
        message : string
    }

    PlayLogReport "1" *-- "0..15" PlayLogRow
    PlayLogRow "1" *-- "*" Item
    Item <|-- FlagItem
    Item <|-- HeldItem
    Item <|-- EnemyItem
    Item <|-- EnemySkillItem
    EnemyItem *-- BattleLog
    EnemyRecord ..> BattleLog : battleLog()
    BattleLog ..> BattleLogId
    SaveLayout ..> PlayLogReport : read by buildPlayLogReport()
```

Which item type each row holds:

| Rows | Item type | `done` |
|---|---|---|
| Battle Intel Reports, Colosseum, Combat Simulator, Odd Jobs, Weapon Abilities, 3 × Dresses, Chapter 14 Resolutions, Hard Chapters | `FlagItem` | the item's story flag is set |
| Manuscripts, Music Discs | `HeldItem` | `count > 0`. For Manuscripts the row's `done` is the summed `count`, as the game counts it |
| Enemy Intel Collected, Enemies Assessed | `EnemyItem` | record bit `0x01` / `0x02` |
| Enemy Skills Learned | `EnemySkillItem` | the skill ID is in the learned-skill list |

`FileInfo` is built in `main.js`, which is the only place that formats dates, so `view.js` stays independent of the clock and locale. `view.js` receives finished strings.

## Example (UML object diagram)

The report for the real save behind `tests/fixtures/real-save.json` (Chapter 10), with the values the in-game Play Log showed for it on 2026-12-08. Only a few of the 15 rows are drawn.

```mermaid
classDiagram
    direction LR
    class report["report : PlayLogReport"] {
        story = "main"
        chapterLabel = "Chapter 10"
    }
    class reports["battle-reports : PlayLogRow"] {
        done = 19
        total = 20
    }
    class intel["enemy-intel : PlayLogRow"] {
        done = 111
        total = 115
    }
    class skills["enemy-skills : PlayLogRow"] {
        done = 3
        total = 4
    }
    class manuscripts["manuscripts : PlayLogRow"] {
        done = 13
        total = 56
    }
    class hard["hard-chapters : PlayLogRow"] {
        done = 1
        total = 18
    }
    report *-- reports
    report *-- intel
    report *-- skills
    report *-- manuscripts
    report *-- hard
```

All 15 in order: 19/20, 11/11, 6/15, 26/26, 111/115, 92/115, 3/4, 13/56, 31/31, 24/24, 3/3, 3/3, 3/3, 1/3, 1/18 (`tests/real-save.test.js`).
