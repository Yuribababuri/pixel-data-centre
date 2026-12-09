# Pixel Data Centre

A cute 8-bit idle game about growing a data centre from a garage Mini PC to a lunar server farm.

## Play

- **Windows:** unzip `Pixel Data Centre-0.1.0-win.zip` and run `Pixel Data Centre.exe`.
- **From source (any OS):** install Node.js, then `npm install` and `npm start`.
- **Quick look in a browser:** open `index.html` directly. Saves are stored per browser.

Controls: click a machine to open it, drag to move it, right-click or Esc to cancel placing.
F11 toggles fullscreen and F12 opens dev tools in the desktop app.

## How it plays

- **Machines:** Mini PC, Tower PC, Workstation, Server Rack, GPU Pod and Mega Rack. Each has slots for
  CPU, GPU, RAM, storage, coolers and PSUs. Parts can be swapped at any time, and CPU/GPU/RAM can be
  overclocked (OC0 to OC5) for more speed at the cost of power and heat. Too much heat throttles the
  machine; too little PSU wattage stops it.
- **Jobs:** 1,200 generated companies across 26 industries post jobs related to their industry, and about
  a third of them branch into a second industry. Jobs are CPU, GPU or mixed, and some need lots of RAM or
  storage. Pay scales with the size of your fleet, the company's size and loyalty, and your upgrades.
  Fame from finished jobs unlocks bigger clients (Startup up to Megacorp).
- **Parts:** 1,140 parody-brand parts (Intol, AMDee, NoVidia, Radeyawn, Corsheir, Samsong, SeaGoat,
  Nocturnal Owl, SeaSoniq and more) across 30 tiers, plus 266 upgrade levels, for 1,406 upgrades total.
  Higher tiers unlock as you earn and are capped by your building.
- **Time:** 2 in-game days pass per real day, with a day/night sky, night lighting and cheaper electricity
  at night. The game catches up on time away (up to 24h, at 50% pay, improvable with upgrades).
- **Prestige:** buy a bigger building (8 in total, Cozy Garage to Lunar Server Farm). You keep stars
  (+10% pay each), fame, client loyalty and your parts collection.

## Code layout

| File | What it does |
| --- | --- |
| `src/data.js` | All content tables and generators: industries, tasks, companies, brands, parts, chassis, buildings, upgrades |
| `src/game.js` | Game state, simulation tick, economy, actions, save/load and offline catch-up |
| `src/render.js` | Pixel-art renderer (all sprites drawn in code, no image files) |
| `src/ui.js` | Side panel tabs, machine inspector, toasts and dialogs |
| `src/main.js` | Boot, main loop and mouse input |
| `electron/main.js` | Desktop window wrapper |

To add content, edit the tables in `src/data.js`: a new industry, brand, product line or upgrade
automatically flows into the generated lists.

Testing tip: open with `index.html?speed=600` to fast-forward time.

## Packaging

`npm run dist:win` builds a Windows zip and portable exe into `dist/`.

Font: Press Start 2P by CodeMan38, SIL Open Font License (see `fonts/OFL.txt`).
All brand names are parodies and not affiliated with any real company.
