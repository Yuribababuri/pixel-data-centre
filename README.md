# Pixel Data Centre

A cute pixel-art idle game about growing a data centre from a garage Mini PC to a lunar server farm.

![Characters](docs/screenshot-characters.png)
![A warehouse full of racks](docs/screenshot-warehouse.png)
![The garden and a shed](docs/garden.png)
![A house from the garden](docs/house-outside.png)

## Play

- **Windows:** download `PixelDataCentre.exe` from the **Releases** page (right-hand side of the repo page)
  and double-click it. Nothing to install. Windows may warn that it's from an unknown publisher (it isn't
  code-signed): click **More info → Run anyway**.
- **From source (any OS):** install Node.js, then `npm install` and `npm start`.
- **Quick look in a browser:** open `index.html` directly. Saves are stored per browser.

Controls: **WASD / arrows** walk, **Shift** runs, **E** opens a machine (or uses furniture),
**F / Space** picks up and puts down machines and furniture. You can also click a machine to open it.
F11 toggles fullscreen and F12 opens dev tools in the desktop app.

## How it plays

- **Start menu:** the buttons appear straight away over a slow, cross-fading slideshow of pictures taken in the
  game (a big data centre by day and night, its server hall, and a cottage garden in spring, at night and in
  snow), starting with one that matches the time of day. The pictures are in `css/menu`. **Continue** jumps back into the save you played last and shows its name, building, cash and
  when it was saved. **New Game** starts a fresh save without touching your others, **Load Game** lists
  every save (play, delete, or import save text as a new slot), **Settings** has sound, graphics, full
  screen and interface colours (shared by all saves), and **Exit Game** closes the app. In game, press
  **Esc** or the ☰ button for Resume, Save now, Main menu and Exit game. Arrow keys and Enter work in the menus.
- **Mouse:** left click a machine to see its parts, right click anything for a menu (see parts, use, move, sell,
  or pet/feed/play with a cat). Drag machines and furniture with the mouse, or pick **Move**: they follow the
  pointer on the quarter-tile grid; left click to put down, right click or Esc to cancel.
- **Cancel placing:** while you carry anything (a new machine, rack, cooler, shed kit, furniture...), press
  **Esc**, right click, or the ✕ Cancel button. Things you picked up go back where they were, and things you
  just bought are refunded in full, so you can clear some space first.
- **Sprint:** hold **Shift** for 1.5× speed. A stamina bar shows over your head; when it runs out you need a
  short breather before you can sprint again.
- **Pets (🐱 Pets tab):** cats and dogs. Adopt from the shelter (new cats and dogs every in-game day) or buy
  from breeders of the 20 most common cat breeds and the 20 most common dog breeds, each with its own coats.
  Every pet is a girl or a boy: a happy girl and boy of the same kind can have a baby once a day, and two
  different breeds give a crossbreed that mixes their looks (crossbreeds can have babies too). Buy food for each
  kind (cats won't eat dog food), toys and furniture (bowls, beds, scratching posts and cat trees). Pets wander,
  nap, eat from bowls by themselves, and dogs love to follow you around. Each happy pet adds +2% job pay (up to
  +10%), and you can keep up to 12. There is also a secret pet behind a code, which only eats meat.
- **Characters** are drawn in a shaded pixel-art style: slimmer heads, longer legs, light from the top left,
  hair strands and outlines in a deep shade of each colour.
- **Updates:** on start the game checks the GitHub releases page for a newer version (Settings → Updates has
  Check now and an on/off switch). From v0.3.0 the Windows exe keeps itself up to date: it downloads the newest
  game files straight from this repo in the background and loads them next start (or at once with **Load it
  now**). The exe itself stays the same. **Beta versions** (Settings → Updates) also fetches test versions
  before they go out to everyone. Settings → Updates → **Undo** goes back to the files inside the exe if
  an update ever breaks something. In a web browser the banner opens the release page instead. Saves are kept
  by Windows per app, so they carry across updates.

- **You:** create your own character (skin, hair style and colour, clothes, glasses/headphones/bow) and walk
  around your building. Every building is randomly generated with enterable rooms: kitchens, bedrooms and
  garages in houses; loading bays and break rooms in warehouses; server halls, cooling plants and control
  rooms in data centres. Furniture can be picked up and moved too. Machines and furniture snap to a
  quarter-tile grid (faint dots show it while you carry something), so you can line PCs up neatly or pack them in.
- **Racks:** Server Racks (8 bays) and Mega Racks (16 bays) are empty frames. Buy 1U Server Units from a
  rack's panel and slot them in; each unit has its own parts and a live activity bar on the rack.
  **GPU Units (2U)** carry 4 GPU slots and take two bays, starting on bay 1, 3, 5 or 7 (and 9 to 15 on a
  Mega Rack), so GPU and CPU units can share one rack. Put units into **clusters A to D** (up to 4 per
  rack) and each cluster works on one job together (speed, RAM and storage add up); solo units take their
  own jobs. Pull units out to the shelf and move them between racks. Name your racks (✏️ in the rack's panel)
  to keep track of them, and group Storage Units into pools A to D. Link up to 4 racks (⛓️ in the rack's panel)
  and clusters A to D reach across all of them, for clusters bigger than one rack. Racks, units and machines can be
  painted any colour.
- **Cloud (☁️ tab):** **Storage Units (2U)** hold 8 SSDs and slot into racks like GPU units. Rent their space
  to companies: storage deals never expire and pay every second, until a company's loyalty drops too low
  (failed jobs cost loyalty, and so does running out of room). Your **internet line** sets the bandwidth:
  long-term contracts share it, and every finished job uploads its results to the company before it pays.
  Upgrade the line in the Cloud tab, and
  research Network Tuning and Peering Deals.
- **Jobs (📋 tab):** **Short-term jobs** are one-off work with a deadline; your sales intern and manager PCs
  take these on by themselves. **Long-term contracts** (AI APIs, game servers, websites, streaming...) must be
  picked by you, and you can pin one to a particular unit or cluster. Each one takes over a machine or cluster that meets its specs and pays every second with no
  end date. Their users (and pay) grow over time and peak in the evening: each running contract shows
  load bars (CPU/GPU, RAM, disk, internet) and how long until it outgrows its machine. An overloaded machine
  pays less and costs loyalty; if no machine meets its specs for 20 minutes of play, the contract fails (the timer
  pauses while the game is closed). Storage customers offer
  better-paying ones.
- **Part specs:** CPUs have real cores, threads and clock speeds, GPUs have shader cores, clocks and VRAM, and
  SSDs have read speeds. More cores and higher clocks mean more compute, more VRAM speeds up GPU jobs, and fast
  disks speed up jobs that need storage.
- **Outside:** walking out of a building leaves the indoor lights and the hum behind. Only the windows glow,
  and machine sounds are muffled. A house's garden is its own space: a little cottage with a garden sized to
  match, and the doors take you between it and the full-size inside.
- **Machines:** Mini PC, Tower PC, Workstation and GPU Pod. Each has slots for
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
- **Real weather (optional):** in ⚙️ Stats, choose auto-detect (rough location from your IP via
  get.geojs.io) or type a town. Current conditions come from Open-Meteo (free, no key) every 15 minutes:
  rain, drizzle, snow, fog, cloud and thunderstorms show outside and in the windows. Cold days give +5–15%
  cooling, hot days cost up to 15%. Off by default; nothing is sent anywhere while it's off.
- **Characters:** soft, rounded chibi with gender, 6 body shapes, 3 heights, 12 hair styles and more. The
  wardrobe (Stats, or press E at any wardrobe) is also a clothes shop: 310 items across tops, bottoms, shoes,
  hats and accessories (54–72 of each), from parody brands. Try things on for free, buy what you like.
- **Sound:** every sound is synthesised live with the Web Audio API (no audio files). Rain, wind, hail,
  thunder after each lightning flash, birds by day and crickets on warm nights all follow the real weather's
  severity. Computers hum, spin their fans up when busy or hot, click their drives and chirp data blips,
  louder the closer you stand and panned left/right. Separate volume sliders in ⚙️ Stats; **M** mutes.
- **Where you live:** only houses have gardens. A house may be detached with a garden all round, a terraced
  house on a street (small front garden, back garden onto an alley, neighbours either side) or a house by
  the woods. Warehouses sit in an industrial estate (tarmac, palisade fence, lorries and containers),
  offices in a business park (paving, car park, railings, trees in planters) and data centres on a fenced
  campus (gravel, chillers, generators). Shading follows the weather: bright and warm in sunshine, dull
  when cloudy, darker in the rain, dark with lightning flashes in a storm, and shadows follow the sun.
- **Retro pixel style (⚙️ Stats → Graphics):** every frame is snapped to a crisp, vibrant palette with
  ordered dithering instead of smooth gradients, with dark leaves (or posts and wires in town) framing the
  view outside and hazy scenery in the distance. Trees, pines and bushes are dithered pixel art lit from the
  top left, woods are dense with layered canopies, grass strands sway in the wind (short when mown), and
  dark ferns and tall grass frame the bottom of the view.
- **Cottages:** from the garden a house is a small, cute cottage (pitched roof, chimney, gable window,
  dormers, shutters and window boxes). Walk into the front (or back) door and a circle closes in and opens
  on the full-size inside; walk out of the door to go back to the garden. Each garden has its own path:
  stepping stones, gravel, herringbone brick, flagstones, bark chips or cobbles, winding a little to the gate.
  Paths and vegetable beds have soft, wavy edges and rounded corners, and neighbouring plots join into one
  bed. With the hoe (**2**) dig the lawn to start a bed or make one bigger, or dig a bit of bed to turn it
  back into lawn (a growing crop goes back in your seed bag).
- **Seasons:** the garden follows today's real date (flipped for the southern hemisphere when your weather
  location is south of the equator). Spring brings blossom and fresh green, summer is lush with flowers and
  butterflies, autumn turns the trees orange, red and yellow and leaves drift down to rake, and winter has
  bare branches, leaf litter and dull grass. The Garden tab says which season it is. Toggle it, the depth layers and "Big pixels" in Stats.
- **Garden (🌱 tab):** walk out of the front (or back) door into a fenced garden with trees, flower beds, a path,
  bench, lamppost, bird bath and more. Keys **1–4** pick a tool (hands, hoe, watering can, mower) and **Q**
  picks a seed; press **E** to till, plant, water, weed, harvest, rake leaves or add compost. 8 crops
  (radish to pumpkin), each with its own likes: rain waters plots and fills the water butt, sun and heat
  speed some crops, frost and hail hurt tender ones, snow settles (build a snowman!), wind blows leaves that
  rot into compost and the lawn keeps growing. A tidy garden adds up to +3% pay. Sell the basket in the tab.
- **Buildings from outside:** step into the garden and the roof appears; walk back in and it fades away.
  Houses are brick with sash windows, a tiled roof, chimney smoke, skylights and solar panels. Warehouses
  have steel cladding, roller shutters, a corrugated roof with skylight strips and turbine vents. Offices
  are glass with rooftop air-con, a stair hut and an atrium skylight. Data centres are concrete with
  louvres, CCTV and rows of rooftop chillers. Windows light up at night, rain darkens roofs and snow
  settles on them. Each type also has its own things outside: bins, log piles, dumpsters, pallets, bike
  racks, chillers, a generator and a tank.
- **Spark, your helper bot:** a little cream-and-terracotta bot with a glowing spark on its antenna pads around your
  building. Pat it (**E** or click), rename it, and feed it computer chips (right click → buy a bag of 5 for $25).
  A well-fed Spark zips about and follows you; when its chest light turns amber or red it's running low and will ask for a chip.
- **The neighbourhood and the park:** a house on a road has an open front gate. Walk down through it and your
  house and garden are put away while the street loads in: rows of houses the size of yours, with closed gates,
  front gardens and back gardens, back alleys with bins, pavements, crossings and three roads. Neighbours come out
  of their front doors, water and rake their gardens, sit out, and walk the pavements and alleys about their day
  (and stay in at night). Stray cats prowl the alleys and nose about in the bins. Cars keep to the left, stop for
  you (with a beep), queue behind each other and turn round the corners at the junctions. Walk up through the
  park's iron gate and it loads like going indoors: paths, a pond, flower beds, benches and people out walking
  their dogs. Press **E** to say hello to someone or stroke a stray. Walk back up through your own gate to go home.
  While you're at home only the odd car or neighbour goes past the end of the garden, and if you step out while
  they're passing, they're still there.
- **Winter on the ground:** with real weather on, what the weather leaves behind lasts as long as it would
  outside and only goes when the weather changes it. Snow builds up centimetre by centimetre while it snows and
  lies for days below freezing; it thaws by degrees, faster in rain or sunshine. Deep snow slows you down and hides
  your feet, and the tracks you walk most get packed into firm, quicker paths with footprints (fresh snow fills
  them in). Frost forms on cold, still, clear nights, turning lawns white and rimming roofs and window corners,
  and goes when the sun gets on it, it warms up or it rains. Puddles take hours to dry and freeze below zero.
  Leaves drift into piles that grow (rake a big pile for more compost); gales scatter them and rain soaks them flat.
- **Walking pets and throwing a ball:** right click a pet → *Take for a walk*. It follows in your footsteps through
  the garden, the street and the park. Out there, hold the left mouse button to wind up a throw (longer = further)
  and let go to throw the ball towards the pointer; your pet runs after it and brings it back.
- **Bushes:** you can push through garden bushes at half speed (their leaves hide your legs), so they never wall you off from the house. Trees stay solid, and furniture can't be dropped on a bush.
- **Sheds:** buy a garden shed or workshop shed and place it anywhere on the lawn with **F** (trees and bushes in the way are replanted beside it, and the lawn just outside its door is kept clear; paths, beds and bins still block). Machines and racks can
  go inside; they add to your building's slots, and outside air cools them on cold days (worse when hot).
- **Room heat and cooling (🛠️ Build → Cooling):** working machines heat the room they're in (idle ones a
  little). Above about 27°C machines cool themselves less well and slow down, and the room turns red with
  heat shimmer. Buy a desk fan, window air con, split air con, CRAC unit or chilled-water CRAH (unlocked by
  your best part tier) and place it with **F**; it pulls heat out towards 18°C and uses electricity. Sheds
  follow the outdoor temperature. The room HUD and inspector show each room's temperature.
- **Worker and manager PCs:** in a machine's inspector, switch it to **Manager**. A manager doesn't take
  jobs itself: it auto-accepts the best offers for its team and makes them faster. Assign workers (or whole
  rack clusters) to it from either side. Its team size grows with its level (upgradable up to 10) and with
  its CPU and RAM; more CPU also makes it decide faster, and from level 3 it's pickier about jobs. Managers
  wear a crown, and selecting one shows lines to its team.
- **Interface colours (⚙️ Stats → Interface colours):** pick a preset (Grape, Midnight, Forest, Sunset,
  Ocean, Mono, Candy, Paper) or set your own background, panel, text and accent colours. Saved between runs.
- **Prestige (⭐ Move tab):** choose your next building from 3 randomly generated ones (house, warehouse,
  office or data centre, each with its own size, machine space, tech cap, scenery and perk). You keep
  everything: machines stay in your old buildings, which keep running and pay you a passive 1–5% of what they
  were making, forever. Parts, upgrades, clothes and stars (+10% pay each) carry over. Moving costs the
  building's price plus 90% of your remaining cash as running costs. Walk back to any building you own.

## Code layout

| File | What it does |
| --- | --- |
| `src/data.js` | All content tables and generators: industries, tasks, companies, brands, parts, chassis, buildings, upgrades |
| `src/game.js` | Game state, simulation tick, economy, actions, save/load and offline catch-up |
| `src/world.js` | Random floor-plan generator (rooms, doors, furniture, garden yard) and tile queries |
| `src/exterior.js` | Building fronts, roofs and yard props for each building type |
| `src/foliage.js` | Pixel-art trees, pines, bushes and grass strands (shaded with dithering, cached) |
| `src/heat.js` | Room temperatures, coolers and how heat slows machines |
| `src/garden.js` | Crops, plots, tools, sheds and how the weather affects the garden |
| `src/people.js` | Character options, clothes catalogue and the character sprite |
| `src/audio.js` | Synthesised weather, machine and UI sounds |
| `src/bot.js` | Spark the helper bot: patting, renaming and feeding it computer chips |
| `src/sprites.js` | 32px sprites for machines, furniture, characters and Spark the helper bot, drawn in code |
| `src/player.js` | Walking, interacting, carrying things, and the character creator |
| `src/render.js` | Camera, floors and walls, y-sorted sprites, day/night sky and lighting |
| `src/ui.js` | Side panel tabs, machine inspector, toasts and dialogs |
| `src/mouse.js` | Mouse controls: click, right-click menu and dragging things |
| `src/town.js` | The neighbourhood and the park: street plan, neighbours, stray cats, cars, the ball and walking pets |
| `src/pets.js` | Cats: breeds, shop, behaviour, sprites and the Pets tab |
| `src/cloud.js` | Storage units, cloud storage, long-term contracts, the internet line and job uploads |
| `src/update.js` | Version number and the update screens (the work happens in `electron/live.js` and `electron/main.js`) |
| `src/menu.js` | Start menu, save slots list, settings and the picture slideshow behind it |
| `src/main.js` | Boot, main loop and mouse input |
| `electron/main.js` | Desktop window wrapper |

To add content, edit the tables in `src/data.js`: a new industry, brand, product line or upgrade
automatically flows into the generated lists.

Testing tip: open with `index.html?speed=600` to fast-forward time, and `?menu=0` to skip the start menu
and go straight into the last save.

## Packaging

Shipping a game update: raise `G.VERSION` in `src/update.js` (for example to `0.3.1`) and push to `main`.
Every player's exe (v0.3.0 or later) notices the higher version, downloads that commit's `index.html`, `css/`,
`src/` and `fonts/`, checks each file against GitHub's checksum, and loads them. Pushes that don't raise the
version aren't sent out, so you decide when an update goes live. No new exe or release is needed.

**Beta versions (testing before everyone gets it):** push the work to the `beta` branch with `G.VERSION` set to a
beta number such as `0.4.0-beta.1` (then `-beta.2`, `-beta.3`… for each new test build). Only players who
switched on Settings → Updates → **Beta versions** (exe 0.3.15 or later) download it; everyone else keeps
following `main` and never sees it. When it's ready, merge it to `main` with `G.VERSION = '0.4.0'`: that counts
as newer than every `0.4.0-beta.N`, so beta players move onto the real release along with everyone else.
Switching Beta off goes straight back to the newest normal version. Version numbers: new features raise the
middle number (`0.4.0`), fixes and tweaks the last one (`0.3.15`).

A new exe is only needed when `electron/` (the window code) changes: bump `version` in `package.json`, build,
and make a GitHub release whose tag holds that version with the portable `.exe` attached. The game downloads it
in the background and swaps it in when it closes.

`npm run dist:win` builds a Windows zip and portable exe into `dist/`.

Font: Press Start 2P by CodeMan38, SIL Open Font License (see `fonts/OFL.txt`).
All brand names are parodies and not affiliated with any real company.
