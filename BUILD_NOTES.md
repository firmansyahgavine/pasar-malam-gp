# Build notes — Pasar Malam GP

## Idea

The field for a kart bounty fills with generic sunset circuits, so this
entry goes somewhere specific: an Indonesian *pasar malam* (night market)
at dusk — striped food stalls, lantern strings, palms, a crowd, and a
turning bianglala ferris wheel in the infield. Items carry the theme too:
sambal boost, payung (umbrella) shield, petasan (firecracker) mine,
magnet koin. Original names, art and sounds throughout; nothing copied
from a commercial game.

## Design choices

- **Top-down camera** following the player with velocity lookahead, so a
  single screenshot shows the track, the grid, item crates, the lap
  counter and rivals at once — exactly what the brief asks the
  screenshots to prove.
- **One spline, every system.** The closed Catmull-Rom centreline drives
  the road ribbon, kerbs, start grid, item rows, coin arcs, minimap, AI
  racing line, off-road detection and lap progress. The picture and the
  rules cannot disagree.
- **Progress by unwrapped spline index**, not checkpoint flags: cutting a
  bend gains nothing because progress only counts centreline samples
  passed, and the grass caps top speed at about half.
- **Drift as the skill move**: hold Shift through a bend, sparks turn
  gold when the charge is full, release for a boost. AI drifts too on
  the higher difficulties.
- **Honest comeback**: item strength tilts toward trailing racers and the
  AI rubber-band is capped at a few percent, so first place is earned,
  not dealt.
- **Deterministic scenery** from a seeded RNG, placed off-road by
  rejection sampling against the centreline; screenshots use `?shot=`
  states that simulate real race seconds through the same physics, so
  they are renders of the game's own code, not mock-ups.

## Verification done

- `node --check` clean on all four game scripts; `node main.ts` writes
  the dossier and fails loudly if a claimed feature is missing from
  source.
- Headless-Chrome playtest: menu → Enter → countdown → 15 s of real key
  driving; race state advanced, AI pack progressed a full lap pace
  (~16 s/lap), item use fired.
- Four screenshots rendered at 1280×720 from the shot states and
  eyeballed: grid + banner + crates, mid-race pack with HUD, shield +
  petasan + item slot, results table.
- No network requests: the game loads four local scripts and nothing
  else; audio is synthesised.

## Known limits

- Single circuit (the brief's 24-hour window); difficulty tiers and the
  item mix carry replay value.
- Keyboard-first, as the brief specifies desktop keyboard and mouse;
  click uses the held item.
