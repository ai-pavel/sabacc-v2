# 🎲 Sabacc Tournament

<p align="center">
  <a href="https://ai-pavel.github.io/sabacc-v2/">
    <img src="assets/social-preview.png" alt="Sabacc Tournament — five players at the table, with a hand of 20 and the choice to draw or pass" width="800">
  </a>
</p>

<p align="center">
  <a href="https://ai-pavel.github.io/sabacc-v2/"><strong>Play Sabacc Tournament</strong></a>
  &nbsp; · &nbsp;
  <a href="https://ai-pavel.github.io/sabacc-v2/sabacc-v1/">Play the 2005 original</a>
</p>

Get as close to **+23 or −23** as you can. Draw another card, protect
one from the generator, or pass and see how the other hands play out.

Choose from five difficulty levels and face one to four CPU opponents.
The game runs in your browser, supports ten languages and saves your
tournament locally.

This anniversary remaster brings back the 2005 Star Wars card game by
Revan (design and code) and Darth Favourite (graphics). Its rules draw
on the Sabacc scene in James Luceno’s *Agents of Chaos I: Hero’s Trial*.
The [original source, Russian rules and FAQ](sabacc-v1/) are included
in this repository.

## Quick start

Open `index.html` in any modern browser — no server or build step required.

For local development, run `make dev` from the repository root. Python 3
serves the game at http://127.0.0.1:8080/ and opens your default browser.
Use `make dev PORT=9000` to change the port. Stop the server with Ctrl+C.

The published site is an installable web app: use the browser's *Install*
or *Add to Home Screen*, and after the first visit it plays offline. The
service worker is registered only over HTTPS, so the local server always
serves your latest edits.

| Command | Purpose |
| --- | --- |
| `make run` | Start the local server without opening a browser |
| `make dev` | Start the server and open the game |
| `make test` | Run the Node.js tests (`node --test`) |
| `make check` | Check JavaScript syntax and run the tests |
| `make build` | Rebuild `_site/` for GitHub Pages, including the 2005 game and the service worker |
| `make icons` | Render the app icons from `assets/icons/icon.svg` (needs Chrome and ImageMagick) |
| `make clean` | Delete the generated `_site/` directory |
| `make help` | List commands |

## At the table

| Action | Control |
| --- | --- |
| Draw a card | **Draw Card** or Space |
| Pass and reveal the hands | **Pass** or P |
| Protect a card | Drag it to your interference field |
| Return a protected card | Click it in the field |
| Leave the table | **Main Menu** or Escape, then confirm |
| Resume a saved tournament | **Continue** in the main menu |

<details>
<summary>Game loop pseudocode for a five-player tournament</summary>


The following scheme traces every main function in `src/game.js`,
showing how control flows from the main menu through a round and into
the next. Pure rule functions (no DOM access) are marked with `·`.

```
INTRO VIDEO (autoplay on page load, dismiss after 6s or Skip button)
  skipIntro()                     ← hides #introVideo overlay

MAIN MENU
  continueGame()                   ← "Continue"
  showDifficulty()                 ← "Start Game"
    startWithDifficulty(key) → gamer()
  showScreen('settingsScreen')     ← "Settings"
  showRules()                      ← "Game Rules"
  showHallOfFame()                 ← "Hall of Fame"
  showCredits()                    ← "Credits"
  exitGame()                       ← "Exit Game"

SETTINGS (sub-screen, persisted in localStorage)
  #nameInput                       ← player name (key: sabacc-player-name)
  #musicToggle (dropdown)          ← music on/off (key: sabacc-music)
  #musicVolume                     ← music volume
  #sfxToggle                       ← sound effects
  #langSelect                      ← language picker (key: sabacc-lang)
  resetHallOfFame()                ← "Reset Hall of Fame"

HALL OF FAME (sub-screen, localStorage key: sabacc-hof)
  renderHallOfFame()                ← top 10 by score / rounds / game time
  hofSort(key)                      ← click column headers to re-sort

GAME RULES (sub-screen, scrollable dark panel)
  showRules()                       ← injects STR.rules.html into #rulesContent

CREDITS (rolling animation screen)
  showCredits()                     ← injects STR.credits.html, plays credits.mp3

────────────────────────────────────────────────────────────────────
gamer()                              ← start a tournament or deal the next round
│ read playerName from #nameInput (default from STR.defaultPlayerName)
│ savePlayerName() → localStorage
│ reset per-round state for all players
│ if first game: gameStartTime = Date.now(), roundCount = 1
│ showScreen('game')
│ startMusic()
│   · loadMusicPref() from localStorage; if "on": set #musicPlayer.src
│ buildGameBoard()
│   · generates card-table, field-slots, tournament-scores DOM
│   · seat order: cpu1, cpu2, human, cpu3, cpu4 (human in the middle)
│ rollCpuFavorites()
│   · rollFavorites() x4  →  players[1..4].favorites[] (10 cards each)
│ dealCards()
│   ├─ drawFromDeck(deck) x10  →  2 cards each for all 5 players
│   ├─ convert(card) → numeric value, compile(card) → display name
│   ├─ render player's cards face up, CPUs face down (wallp.gif)
│   └─ clearLog()
│       ├─ opps()
│       │   · pickOpponents() → 4 distinct race names (Fisher-Yates shuffle)
│       │   · set players[1..4].name/race, avatar images
│       │   · log "Your opponents are A, B, C and D"
│       ├─ if first game: log welcome message
│       │   else: log "Round N", increment roundCount
│       ├─ updateScore()
│       │   · scoreHand(players[0].cards, players[0].fieldValue) → score
│       │   · log "Your current score: N"
│       ├─ updateTournamentPanel()
│       └─ clear generator text fields
│ setupDragAndDrop()
└─ game board is now interactive

────────────────────────────────────────────────────────────────────
PER TURN (player clicks "Next turn"):
────────────────────────────────────────────────────────────────────

turn()                               ← onClick="turn()" on Next turn
 │ log separator line
 │
 │ for each seat in SEAT_ORDER (cpu1, cpu2, human, cpu3, cpu4):
 │   if seat is human:
 │     humanTurn()
 │       if not passed and deck not depleted:
 │         · drawFromDeck → card, convert, compile
 │         · placeCard() into player's slot 2→3→4
 │         if slot 4 filled: disable #turnBtn, passed = 1
 │     checkBomb()                      ← only for the player
 │       · score 0 / >23 / <-23  →  toast "You bombed!", disable turn
 │       · score ±23             →  toast "Pure Sabacc!", same
 │   else:
 │     cpuTurn(player, seatIdx)
 │       · cpuWantsToDraw(score, threshold, personality)?
 │       if yes:
 │         · drawFromDeck → card, convert, compile
 │         · placeCard() → first empty slot 2→3→4
 │         if slot 4 filled: passed = 1
 │       if no: passed = 1, log "X passes"
 │
 │ for each CPU seat:
 │   cpuInterAI(player, seatIdx)
 │     · scan hand for a card in player's favorites[]
 │     · if found and field unused: move it to interference field
 │       (protected from generator swaps)
 │
 │ generate()                          ← the randomizer pot
 │   · pickGeneratorCards(deck) → { g1, g2 }  (g1 lookup, g2 drawn)
 │   · compile(g1) → q1, compile(g2) → q2
 │   · log "Random generator replaced card X with Y" only on a hit
 │   · display q1, q2 in #genCard1, #genCard2
 │   · generatorSwap(hands, g1, g2) → swap across all 5 players
 │   · re-render any swapped card images
 │   · updateScore()
 │
 └─ scrollLog()

────────────────────────────────────────────────────────────────────
PASS (player clicks "Pass"):
────────────────────────────────────────────────────────────────────

pass()                               ← onClick="pass()" on Pass
 │ players[0].passed = 1
 │ while any CPU has passed != 1:
 │   turn()
 │
 │ reveal all CPU face-down cards
 │ recompute all scores
 │
 │ showRoundSummary() → wait for Continue → continueNextRound()
 │
 │ scoreRound()
 │   · isIdiotsArray() check for each player (Idiot + 2 + 3 = Pure Sabacc)
 │   · evaluateRound(score) for each:
 │       bomb           → roundPoints -24, tournamentDelta -24
 │       pure sabacc    → roundPoints +24, tournamentDelta +46
 │       valid          → roundPoints |score|, tournamentDelta |score|
 │   · add tournament deltas to each player's points
 │   · applyLeaderBonus():
 │       if no pure sabacc this round:
 │         find highest roundPoints scorer
 │         if unique: +roundPoints/2 to their tournament total
 │         if tied: no bonus
 │   · updateTournamentPanel()
 │
 │ resetRound()
 │   · clear all hands, card files, field values, pass flags, scores
 │   · rebuild deck = buildDeck()
 │   · reset card images to blank/wallp, field images to field.gif
 │
 │ decideWinner(players.map(p => p.points))
 │   · find any player > WIN_THRESHOLD (preset: 100/500/1000/2500/5000)
 │   if no winner yet:
 │     gamer() → deal next round
 │   else:
 │     recordHallOfFame() for a human victory
 │     clearSavedGame()
 │     showEndScreen(winner) → Main Menu or Play Again

────────────────────────────────────────────────────────────────────
PLAYER INTERFERENCE FIELD (drag and drop):
────────────────────────────────────────────────────────────────────

moveToField(slotIdx)           ← drag a player card to the field
 │ if slot is empty: return (no-op)
 │ if field is occupied: toast "Interference field is occupied!"
 │ else:
 │   move card value → fieldValue
 │   render field image with the card, blank the slot
 │   remember which slot was blanked

retrieveFromField()             ← click on the field image
 │ if field is empty: toast "Nothing to put back..."
 │ else:
 │   restore the saved card back to its original slot
 │   re-render the slot, reset field image

────────────────────────────────────────────────────────────────────
PURE RULE FUNCTIONS (no DOM access, exported for testing):
────────────────────────────────────────────────────────────────────

 · buildDeck()            → 76 card filenames (1-15 x 4 suits + 16 face cards)
 · convert(card)          → numeric value (Idiot=0, Queen=±2, ..., Senator=±17)
 · compile(card)          → "N of <Suit>" or "<Face> (+/-)" or "Idiot"
 · scoreHand(cards, field)→ sum of non-empty slots + field value
 · evaluateRound(score)   → { roundPoints, tournamentDelta }
 · applyLeaderBonus(pts)  → adjusted tournament points with +best/2 bonus
 · decideWinner(points)   → { index, tie, points } for first > WIN_THRESHOLD
 · cpuWantsToDraw(score)  → |score| < threshold && score != 0
 · pickOpponents()        → 4 distinct race names
 · swapCardInLocations()  → new { locs, cards } with oldCard replaced by newCard
 · randomGeneratorStep()  → { swapped, g1, g2, deck } (no card leak)
 · generatorSwap(hands)    → swap across arbitrary number of players
 · pickGeneratorCards()   → { g1, g2 } (g1 lookup, g2 drawn from deck)
 · rollFavorites()        → 10 random card filenames for CPU field AI
 · refreshCpuRaces()      → rebuild CPU_RACES from STR.cpuRaces (locale-aware)
```

</details>

## Game loop

### 1. Main menu

The menu highlights **Continue** when a saved tournament is available.
Otherwise it highlights **Start Game**.

- **Start Game** opens the difficulty picker. Each preset sets the number
  of opponents, personality pool and tournament target.
- **Settings** controls player name, language, sound and music. You can
  also clear the saved game or reset the Hall of Fame.
- **Game Rules** shows a scrollable dark panel with the full rules
  (deck composition, scoring, generator, interference field, tournament).
- **Hall of Fame** shows the top 10 tournament results (sortable by
  score, rounds, Pure Sabaccs or game time), persisted in `localStorage`.
- **Credits** opens a rolling credits animation with music.
- **Exit Game** attempts to close the tab.

### 2. Opponent selection

| Difficulty | CPU opponents | Points to exceed |
| --- | ---: | ---: |
| Youngling | 1 | 100 |
| Padawan | 2 | 500 |
| Knight | 3 | 1,000 |
| Sith Lord | 4 | 2,500 |
| Grand Master | 4 | 5,000 |

Each opponent gets a distinct race drawn from a pool of five. Race sets
the base pass threshold, and personality affects when the opponent draws.

### 3. Dealing

`dealCards()` draws two cards per player from a freshly built
76-card deck. The player's cards are face up; CPU cards are face down
(shown as `wallp.gif`). The event log is initialized with the player's
name and a welcome message.

### 4. Turn structure

Each click of **Draw Card** runs `turn()`:

1. **Players act in seat order**
   - Active CPUs decide whether to draw based on hand value and personality
   - Human draws a card into their first empty slot (2 → 3 → 4)
   - Bomb check runs after the human's draw
2. **CPU interference-field AI** runs for each opponent, moving a
   favorite card into the field if the field is empty
3. **Generator** fires (`generate()`) — see below
4. Final bomb check after the generator

A CPU passes with a full hand, a bomb or an Idiot's Array. Normally it
stops at its race threshold. A folder stops two points earlier and a
risk-taker two points later. A bluffer has a 50% chance to draw at
the exact threshold. The player auto-passes when their 5th slot fills,
or can click **Pass** at any time.

### 5. The generator (randomizer pot)

The generator targets one of all 76 cards and draws a different card
from the remaining deck. The two fields show the target and replacement.
Only unprotected cards in hands can change. A miss still consumes the
draw, but only an actual swap plays a sound and appears in the log.

### 6. Interference field

Each player has an interference field that holds one card. A card in the
field still counts toward the hand's score but is protected from the
generator's swaps.

- **Player**: drag a card to your field (`moveToField()`); click your
  field image to retrieve it (`retrieveFromField()`). Only one card at
  a time.
- **CPUs**: automatically move a favorite card to their field when one
  appears in their hand (`cpuInterAI()`).

### 7. Passing and round end

When the player clicks **Pass**, `pass()` runs:

1. Sets `passed = 1` and keeps calling `turn()` until all CPUs have
   passed
2. Reveals all CPUs' face-down cards
3. Shows **Round Results** and waits for **Continue**
4. Calls `scoreRound()` to update tournament points and the standings
   panel
5. Calls `resetRound()` to clear the board for the next round
6. Checks for a tournament winner via `decideWinner()`

### 8. Scoring

Hand score = sum of all card values (including the interference field).
Sign is irrelevant — |score| is what matters.

| Score | Result | Round points | Tournament delta |
|-------|--------|-------------|-----------------|
| 0, > 23, < -23 | Bomb | -24 | -24 |
| exactly ±23 (or Idiot's Array) | Pure Sabacc | +24 | +46 |
| 1–22 or -22 to -1 | Valid | Absolute score | Absolute score |

**Round-leader bonus**: the single highest scorer in a round (when no one
hit Pure Sabacc) gets an extra +roundPoints/2 added to their tournament
total. Ties for highest get no bonus.

**Idiot's Array**: Idiot (0) + 2 + 3 = 23 counts as Pure Sabacc.

### 9. Tournament end

The tournament ends when at least one player exceeds the target for
the selected difficulty. The highest total wins. Equal top scores result
in a tie.

The final screen shows your score, rounds played, Pure Sabaccs and time.
The Hall of Fame records your victories. Choose **Play Again** to start a
fresh tournament at the same difficulty or **Main Menu** to return.

### 10. Cards

The 76-card deck:

- **Numbered cards (60)**: 1–15 in four suits — Coins (c), Flasks (f),
  Sabers (p), Staves (s). Value = face value.
- **Face cards (16)**: each has a positive and negative variant:

  | Code | Name | Value |
  |------|------|-------|
  | i1/i2 | Idiot | 0 |
  | q1/q2 | Queen of Madness | +2 / -2 |
  | e1/e2 | Endurance | +6 / -6 |
  | b1/b2 | Balance | +8 / -8 |
  | d1/d2 | Duelist | +11 / -11 |
  | c1/c2 | Commander | +13 / -13 |
  | a1/a2 | Ace | +15 / -15 |
  | s1/s2 | Senator | +17 / -17 |

### 11. Internationalization

The game supports 10 languages (English, Russian, Spanish, French,
German, Polish, Italian, Portuguese, Japanese, Chinese). All human-facing
strings live in `src/i18n/*.js` and are exposed on `window.STR` by the
i18n loader. The language picker is in Settings, and the choice is
persisted in `localStorage`. DOM elements with `data-i18n` attributes
are automatically translated on locale change.

## Project structure

```
index.html              Game page (intro video, main menu, settings,
                        rules, hall of fame, credits, game, end screen)
manifest.webmanifest    Web app manifest (name, colors, icons)
sw.js                   Service worker template; `make build` fills in the
                        file list and cache name
src/
  game.js               Game flow, rendering, audio and saves
  rules.js              Deck, scoring, generator and CPU decisions
  style.css             Layout and theming
  pwa.js                Registers the service worker on the published site
  i18n/
    loader.js           i18n registry + window.STR accessor + onLocaleChange hook
    init.js             Language picker + DOM [data-i18n] applier
    en.js               English (🇬🇧)
    ru.js               Russian (🇷🇺 Русский)
    es.js               Spanish (🇪🇸 Español)
    fr.js               French (🇫🇷 Français)
    de.js               German (🇩🇪 Deutsch)
    pl.js               Polish (🇵🇱 Polski)
    it.js               Italian (🇮🇹 Italiano)
    pt.js               Portuguese (🇵🇹 Português)
    ja.js               Japanese (🇯🇵 日本語)
    zh.js               Simplified Chinese (🇨🇳 简体中文)
assets/
  social-preview.png    README cover and social preview
  icons/                App icon (icon.svg) and its PNG renders
  cards/                76 card faces + blank.gif + field.gif + wallp.gif
  audio/                cantina.mp3 (in-game) + credits.mp3 (credits screen)
  avatars/              CPU race avatars (cpu1-5.gif) + default.gif + blank.gif
  images/               bg.jpg (starfield) + table.jpg (felt) + bith.jpg (log bg)
  ui/                   gb.gif, ib.gif, back3.gif, generator.gif (panels)
  video/                intro_video.mp4 (opening animation)
  prompts/              Video generation prompts
test/
  game.test.js          Game flow, saves and navigation
  rules.test.js         Unit tests for game rules
ANALYSIS.md             Original 2005 code analysis and bug inventory
sabacc-v1/              Original 2005 game (formerly the sabacc-v1 repo)
```

## Credits

- **Idea**: Revan (revan1@mail.ru)
- **Code**: Revan (revan1@mail.ru)
- **Testing & debugging**: Revan
- **Graphics**: Darth Favourite (favourite_2003@mail.ru)
- **Music**: Mark Griskey (KOTOR II: Iziz Cantina) / John Williams (Star Wars: End Credits)
- **Thanks**: James Luceno, for the book *Agents of Chaos I: Hero's Trial*
- **Special thanks**: Denis Konstantin (Sabacc Tour table)
- **Packaged with**: [Natata eBook Compiler](https://web.archive.org/web/20021123121929/http://natata.hn3.net/)
- **And also**: George Lucas, for the *Star Wars* saga; Microsoft, for Notepad

All rights, design, etc. belong to Lucasfilm, Ltd. Star Wars and related
marks are trademarks of Lucasfilm.
