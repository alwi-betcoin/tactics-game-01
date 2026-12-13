[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alwi-betcoin/tactics-game-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/alwi-betcoin/tactics-game-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

# ⚑ The Ninth Banner

A complete turn-based tactics game in the browser. Five banner-bearers — a
shield-wall Vanguard, a charging Lancer, a hilltop Archer, a burning
Cindermage, and a healing Mender — face the Hollow Host across three
escalating missions: a contested ford, haunted ruins, and the Hollow
Captain himself.

Every decision is readable before you commit: blue tiles show exactly where
a unit can move (terrain costs included), red tiles show weapon range, and
clicking a foe opens a full damage forecast — hit %, damage range, crit %,
every terrain modifier named, and whether the enemy will counterattack.
Then the enemy phase answers: husks shamble in, skitters hunt your wounded,
spitters lob venom from range, and brutes smash whatever stands in front of
them. Misses tell you why (`MISS (cover!)`), the combat log narrates every
blow, and victory earns a scored ledger with an S–E grade.

## How to play

1. Pick a mission on the title screen.
2. On **your phase**, each banner-bearer may **move once** (blue tiles) and
   **act once** — attack, heal, or use an ability — in any order.
3. Click a red-ringed foe to see the forecast, then confirm the attack.
4. Press **END TURN** and survive the enemy phase. Repeat until one side
   falls. Defeat every foe to win; lose all five heroes and the banner falls.

## The squad

| Hero | Class | Role |
| --- | --- | --- |
| Bram | **Vanguard** | 34 HP armoured anchor. ★ Shield Bash: stuns a foe for a round. |
| Sera | **Lancer** | Reach-2 lance, move 6. +4 damage after moving 3+ tiles. ★ Skewer hits the foe behind the target too. |
| Wren | **Archer** | Longbow range 2–4 (cannot shoot adjacent). ★ Deadeye: +30 hit, +6 dmg, +25 crit. |
| Ilya | **Cindermage** | Ember staff range 1–3, sets foes burning (−3 HP/round). ★ Ember Nova splashes neighbours. |
| Odette | **Mender** | Click a hurt ally to heal 11 HP. ★ Radiance heals all allies within 2 for 8. |

Abilities run on cooldowns shown in the unit card. The enemy fields Husks,
fast Skitters, ranged Spitters, 38-HP Brutes, and — in mission III — the
46-HP Hollow Captain with reach 2.

## Terrain

- **Forest** — cover: attackers suffer **−25 hit** against the occupant.
- **Hill** — high ground: ranged attacks from a hill get **+15 hit, +2 damage**.
- **Ford** — shallow water: costs **2 movement** to enter.
- **Ruin** — blocked, and **blocks line of sight** for ranged attacks.
- **Shrine** — heals its occupant **4 HP** at the start of each round.

## Controls

- **Mouse** — click to select / move / target; buttons for Ability, Wait, End Turn.
- **Tab** — cycle to the next ready unit. **WASD / arrows** — move the cursor.
- **Enter** — confirm (forecast or cursor tile). **Esc** — cancel.
- **1** — ability. **2** — wait. **E** — end turn. **H** — help. **R** — restart. **M** — mute.

## Missions

1. **I. The Ford of Ashes** — 7 foes across a river chokepoint.
2. **II. Ruins of the Ninth** — 8 foes among sight-blocking ruins.
3. **III. The Hollow Captain** — 9 foes led by the Captain himself.

Winning shows a victory ledger: rounds, survivors, damage dealt/taken,
healing, crits, total score, and a grade from S to E. Next-mission,
replay, and title buttons carry you onward.

## Tech notes

Pure static files under `game/` — canvas 2D, ES modules, WebAudio bleeps.
**No network requests, no external assets, no libraries.** Combat rolls use
a seeded RNG (`?seed=N` replays the same battle), and
`?shot=start|play|forecast|end` stages deterministic scenes for screenshots.
Serve the folder with any static server (or `node serve.ts` from the repo
root) and open it in a desktop browser.
