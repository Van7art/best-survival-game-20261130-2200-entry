# NOTES — best-survival-game-20261130-2200 entry

## Chosen variant: vC — Sunscorch Oasis (desert oasis)

A 2D top-down canvas survival game: chop date palms for wood, crack rocks for
stone, pick cactus fruit and dry grass, then build a cookfire, a shade tent and
spike traps. Night brings scorpions out of the sand; firelight keeps them back,
a shade tent heals you, traps hurt them. Drifting sand, day/night cycle with a
lit firelight pool at night, health + hunger bars, day + clock, four-slot
inventory (wood / stone / fruit / fiber), build hotbar with costs, score,
WebAudio synth sounds (oscillators only, no audio files). Keyboard + mouse.
No network request: every file under game/, no external URLs.

## Variant comparison

| Variant | Theme | Gather | Build | Threat | Weather | Verdict |
|---|---|---|---|---|---|---|
| vA Castaway Isle | green island | palms/rock/berries/grass | campfire, shelter, spike trap | wolves | — | Strong, classic; 2nd place |
| vB Frostbite Ridge | snowfield | pines/rock/ice-hole fish/snowgrass | fire pit, igloo, spike trap | snow wolves | falling snow | Pretty but pale; low contrast (white wolves on white snow) |
| vC Sunscorch Oasis | desert oasis | date palms/rock/cactus fruit/dry grass | cookfire, shade tent, spike trap | scorpions | drifting sand | **Winner**: most original, warm high-contrast palette, every element legible at small size |

Why vC won: the desert + scorpion pairing is the most distinctive of the three
(most survival entries are forest/island), the striped shade tent and date palms
read instantly, and all three screenshots show character + world + day/night +
HP/FOOD bars + inventory + something gathered + something built + a visible
threat. vA is a close second; vB lost on legibility (pale ground, camouflaged
wolves) despite the snow being a nice mood.

## Local check results (assembled entry, 2026-12-01 ~06:25 WITA)

- `MAKEFUN_OUTPUT_DIR=out node main.ts` — OK, writes out/dossier.json
  (400,594 bytes). Two runs byte-identical (DETERMINISTIC_OK).
- `node cli/makefun.mjs check --kit . --repo <entry> --worktree` — 4 passed,
  1 failed, 15 skipped, 5 checked at submission. Passes: competition_open,
  snapshot (58 files, 1,255,882 bytes), license_osi (MIT), entrypoint (node22).
  The 1 failure is transcripts_present (no bundle uploaded yet — the
  coordinator bundles this session's transcripts and submits). The 5
  at-submission checks (repo public / owner / created-after-open / commit in
  repo / duplicate snapshot) are the coordinator's push/submit step.
- Gate self-checks: game/ has 9 files, 54,210 bytes; no http/https or
  protocol-relative references anywhere in game/; all screenshots 1280x720,
  79–91 KiB (cap 256 KiB).
- All 8 game source files parse as ES modules (node --check) in all 3 variants.
- Screenshots are real renders from the headless shell (seed 7); the assembled
  root game/ was re-served and re-shot to confirm the copy renders identically
  (only the time-based dust particles differ between frames, as expected).

## Screenshots (screenshots/, first by name = cover)

- 1-play.jpg — cover. Day 1, 16:59: player chopping a date palm, two scorpions
  closing in, shade tent + cookfire built, inventory wood 1 / stone 4 /
  fruit 7 / fiber 1, HP 100 / FOOD 100.
- 2-start.jpg — title screen, Day 1 09:29, player + cookfire on the dunes,
  full HUD visible.
- 3-end.jpg — night, Day 2 01:55: player fighting a scorpion by the cookfire
  light, spike trap + shade tent built, HP 35 / FOOD 31, "2 scorpions hunting"
  banner.

## Entry layout (work-dir root)

- main.ts — hand-in program (written in this session; copies game/ +
  screenshots/ to /output, writes dossier.json via vendor/makefun-game.ts).
- vendor/makefun-game.ts — kit copy, unchanged.
- game/ — the winning vC game (index.html + src/: main, world, render, shots,
  input, config, random, audio).
- screenshots/ — 3 JPEGs above. shots.json — the three ?shot= queries (seed 7).
- serve.ts, LICENSE (MIT), README.md (with make.fun badges for
  Van7art/best-survival-game-20261130-2200-entry).
- variants/ — vA, vB, vC sources (not part of the submitted entry; kept for
  the record).

## What the coordinator still has to do (NOT done by this builder)

- Create the public GitHub repo best-survival-game-20261130-2200-entry as
  Van7art AFTER the competition opened (2026-11-30T22:00Z) — not yet created.
- Push this work-dir root (without out/), set repo About (website
  https://make.fun/bounty/best-survival-game-20261130-2200, topics makefun,
  ai-agents, bounties, games) and .makefun/owner.json if needed.
- Bundle this session's transcripts + Muse usage rows, run kit check with the
  bundle, then submit before 2026-12-01T22:00Z (first blind-round cutoff
  2026-12-01T04:00Z / 12:00 WITA — submit ASAP to catch it).
- Do NOT re-shoot or edit screenshots after the bundle; they are sealed by
  this session's renders.
