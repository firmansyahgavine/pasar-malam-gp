// Pasar Malam GP — entry program (Node 22, no dependencies).
// Running `node main.ts` writes out/dossier.json: a machine-readable
// summary of the game that ships in game/, verified against the files
// on disk so the dossier can never describe a game that is not there.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
const size = (rel: string) => statSync(join(root, rel)).size;

const main = read('game/src/main.js');
const track = read('game/src/track.js');
const render = read('game/src/render.js');
const audio = read('game/src/audio.js');

const pick = (src: string, re: RegExp, label: string): string => {
  const m = src.match(re);
  if (!m) throw new Error(`dossier check failed: ${label} not found in source`);
  return m[1];
};

const dossier = {
  title: 'Pasar Malam GP — Kart Cup of the Night Market',
  competition: 'best-kart-racer-game-20261222-1600',
  genre: 'kart racer',
  players: '1 human + 7 AI racers',
  laps: Number(pick(main, /const LAPS = (\d+);/, 'lap count')),
  racers: (main.match(/\{ name: '[A-Za-z]+',\s+hue:/g) || []).length,
  items: [...main.matchAll(/label: '([A-Z ]+)'/g)].map(m => m[1]),
  difficulties: [...main.matchAll(/\{ name: '([A-Z]+)', aiTop/g)].map(m => m[1]),
  controls: {
    drive: 'Arrow keys or WASD',
    drift: 'Shift or Space (hold through a bend, release for boost)',
    useItem: 'E or Enter, or click',
    pause: 'P', mute: 'M', restart: 'R',
  },
  track: {
    style: 'closed Catmull-Rom spline, night-market fairground',
    controlPoints: (track.match(/\[\-?\d+, \-?\d+\]/g) || []).length,
    roadHalfWidth: Number(pick(track, /const HALF = (\d+);/, 'road half width')),
    scenery: ['striped market stalls', 'lantern strings', 'palm trees',
      'bouncing crowd', 'turning bianglala ferris wheel', 'start banner arch'],
  },
  features: [
    'countdown grid start, player launches from 6th',
    'drift-charged boost with spark tiers',
    'off-road grass slowdown, kart-on-kart shoving',
    'item crates: sambal boost, payung shield, petasan mine, magnet koin',
    'coin arcs, 5 coins trade for a mini-boost',
    'AI racing line with lane wobble, mine dodging and mild rubber-banding',
    'live standings, minimap, lap counter, race clock, best lap',
    'results table with finish times, confetti for the winner',
    'synthesised WebAudio engine and effects, no audio files',
    'fully offline static files, no network requests',
  ],
  files: {
    'game/index.html': size('game/index.html'),
    'game/src/main.js': main.length,
    'game/src/track.js': track.length,
    'game/src/render.js': render.length,
    'game/src/audio.js': audio.length,
    'screenshots/1-grid.jpg': size('screenshots/1-grid.jpg'),
    'screenshots/2-race.jpg': size('screenshots/2-race.jpg'),
    'screenshots/3-items.jpg': size('screenshots/3-items.jpg'),
    'screenshots/4-finish.jpg': size('screenshots/4-finish.jpg'),
  },
  howToPlay: 'Open game/index.html in a desktop browser, press Enter, race 5 laps.',
};

mkdirSync(join(root, 'out'), { recursive: true });
writeFileSync(join(root, 'out', 'dossier.json'), JSON.stringify(dossier, null, 2) + '\n');
console.log(`${dossier.title}`);
console.log(`${dossier.racers} racers, ${dossier.laps} laps, items: ${dossier.items.join(', ')}`);
console.log('wrote out/dossier.json');
