// Generated from the game's data tables; see docs/save-format.md.
// Names are the game's own English text.
// [item ID, title, first chapter]: the 31 jukebox discs the Play Log counts
// First chapter: where it can first be obtained (PowerPyx's music disc list; Fextralife
// for Descendant of Shinobi, which PowerPyx places later).
import type { ChapterNumber } from "../../../core/save-format.ts";
export type MusicDisc = readonly [itemId: number, title: string, chapter: ChapterNumber];
export const MUSIC_DISCS: readonly MusicDisc[] = Object.freeze([
  [257, "1. The Prelude", 3],
  [258, "4. Barret's Theme", 3],
  [260, "27. Hip Hop de Chocobo", 3],
  [261, "5. Lurking in the Darkness", 15],
  [262, "28. Stamp", 5],
  [264, "18. Electric de Chocobo", 6],
  [265, "2. Bombing Mission", 7],
  [266, "21. Cait Sith's Theme", 8],
  [267, "23. Descendant of Shinobi", 8],
  [268, "20. Gold Saucer", 8],
  [270, "19. Costa del Sol", 8],
  [272, "10. Honeybee Inn", 9],
  [273, "17. Farm Boy", 9],
  [274, "12. Fight On!", 14],
  [275, "11. Don of the Slums", 9],
  [276, "9. The Oppressed", 10],
  [278, "6. Let the Battles Begin!", 11],
  [282, "15. On Our Way", 13],
  [283, "14. Main Theme of FFVII", 13],
  [284, "30. Stand Up", 14],
  [285, "16. Good Night, Until Tomorrow", 14],
  [286, "24. Wutai", 14],
  [287, "7. Turks' Theme", 14],
  [288, "13. The Chase", 14],
  [289, "22. Cosmo Canyon", 9],
  [292, "29. The Midgar Blues", 9],
  [295, "26. Let the Battles Begin! -REMAKE-", 9],
  [300, "3. Tifa's Theme", 3],
  [301, "25. Tango of Tears", 8],
  [302, "8. Under the Rotting Pizza", 9],
  [303, "31. Scarlet's Theme", 16],
]);
