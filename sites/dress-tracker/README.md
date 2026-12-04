# ff7r-dress-tracker

**Live page:** https://vietchinh.github.io/ff7r-dress-tracker/

A static web page that reads a FINAL FANTASY VII REMAKE INTERGRADE (PC) save file in your browser. It shows which of the nine Wall Market dresses you already have and which you still need. The file is never uploaded, nor edited. Just checked on the flags that claude has uncovered. Which you can read its documentation here.

## How it works
The game's **Play Log** counts nine permanent story flags, `stfSeeChangeCloth_00`–`_08`. These are story-flag bits 150–158. The story-flag bitfield starts at save offset `0x42780`, and flag *n* is bit `n % 8` of byte `0x42780 + n/8`.

| | Dress 1 | Dress 2 | Dress 3 |
|---|---|---|---|
| Cloud  | `_00` | `_03` | `_06` |
| Tifa   | `_01` | `_04` | `_07` |
| Aerith | `_02` | `_05` | `_08` |

Choices for each run:
- Tifa: `stf030_SLUM7_Tifa_Costume1/2/3` (bits 7062–7064), set by the Chapter 3 bedroom answer. Mature, Sporty and Exotic give dresses 1, 2 and 3.
- Aerith: `stf080_AerithDressRankA/B/C` (bits 5826/5825/5824), set by her Chapter 8 rank. A gives dress 3, B dress 2 and C dress 1.

All of this was found by reading the game's code and its runtime data, and checked against the in-game Play Log.

Licensed under GPL-3.0. Unofficial fan tool, not affiliated with Square Enix.

## Privacy
The save file is read with `File.arrayBuffer()` into memory and never stored or sent. The page has a Content-Security-Policy that blocks all network connections (`connect-src 'none'`) and only allows its own inline script, pinned by its SHA-256 hash. **If you edit the `<script>`, update the `sha256-…` hash in the CSP meta tag**, otherwise the browser will block the script.
