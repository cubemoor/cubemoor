# Cubemoor 1.0.1 (TypeScript + Three.js)

Voxel sandbox in the style of Minecraft Beta. Infinite procedural world, survival & creative.

## Run
`npm install && npm run dev`  |  build: `npm run build`  |  serve build: `npm run preview`
Stack: Vite 8.3.1, TypeScript 7.0.2, Three.js r186 (0.186.1), i18next 26 (English / Русский, switch in Options → Language; texts live in `src/i18n.ts`, block/item names are looked up by their English name; Cyrillic glyphs come from the Tiny5 pixel font). Test tunnel: `cloudflared tunnel --url http://localhost:4173 --protocol http2`

## Features
- **Survival**: 10 hearts, fall damage (>3 blocks), drowning, lava, cactus, TNT blast damage, slow regeneration, death screen (items drop where you fell), armor reduces damage (4 %/point) and wears out.
- **Tools & mining**: wood / stone / iron / diamond pickaxe, axe, shovel, sword; mining speed and harvest tiers like the original (stone needs a pickaxe, iron ore a stone pickaxe, gold/diamond an iron pickaxe, obsidian a diamond pickaxe); durability bars.
- **Armor**: leather / iron / gold / diamond, 4 slots in the inventory, shown on the live 3D character.
- **Crafting**: 2x2 in the inventory, 3x3 crafting table, furnace (fuel + smelting), chest.
- **Blocks (60 placeable)**: grass, dirt, stone, cobble, sand, sandstone, gravel, clay, snow, ice, logs & leaves (oak/birch/spruce), planks, glass, bricks, stone bricks, bookshelf, ores (coal/iron/gold/diamond) and blocks, obsidian, cactus, sugar cane, flowers, mushrooms, tall grass, dead bush, TNT, torches (real coloured light), lava, 15 wool colours, crafting table, furnace, chest.
- **Mobs**: pigs, cows, sheep, chickens (Minecraft-style: a freshly generated chunk gets a herd of 2-4 animals with 10 % chance, animals never despawn, sleep with their chunk and are saved with the world; no endless respawning); hostile zombies, skeletons (bow, keep distance) and creepers (fuse + explosion) spawn only at night on the surface or deep in dark caves, never in daylight; undead burn in sunlight; zombies are slower than the player and swim/wade slowly. Villagers (Minecraft-style model, 3 professions: farmer / librarian / blacksmith) walk around their village and trade through a trade window (RMB).
- **Hunger**: 10 food points, drains with sprinting/jumping/mining/fighting, regeneration when full, starvation down to 1 heart; sprint disabled at low food. Bread, apples, meat etc. restore food.
- **Farming**: hoe turns dirt/grass into dark furrowed farmland (wet variant if water is within 4 blocks), seeds -> wheat (7 growth stages, faster near water), wheat -> bread. Tall grass drops seeds.
- **Beds**: real 2-block beds (wool + planks), placed in the direction you face; RMB at night lies you down, skips the night, sets respawn point (only if no monsters nearby). Breaking either half removes the whole bed.
- **Doors**: wooden door (6 planks, 2 blocks tall); RMB opens/closes, closed doors are solid. Every village house has a real door; villagers open doors when walking and they close by themselves.
- **Explosions**: Minecraft-style animated smoke/flash puffs, debris particles, layered boom sound; blocks also crumble into particles when broken.
- **Flint & steel**: iron ingot + flint. RMB on TNT lights it (1 durability). Also: TNT = gunpowder + sand (or the old coal recipe).
- **Bow & arrows**: hold RMB to draw, release to shoot (arrows: flint + stick + feather; bow: sticks + feathers - house recipe).
- **Villages**: generated in unexplored chunks (~55 % of 96x96 regions): well, lamp posts, gravel roads, houses (bed / furnace+chest / library), wheat farms, villagers, loot in chests. Desert villages use sandstone. F3 debug shows "Nearest village".
- **Sound**: real recorded samples (footsteps by surface: grass/dirt/stone/wood/sand/gravel/snow/cloth/metal/glass/water, mining hits, block break/place, TNT explosion + fuse, flint & steel, bow, doors, chests, eating, hurt/fall damage, tool break, item pickup, splash, cave ambience, and voices of pig/cow/sheep/chicken/zombie/skeleton/creeper/villager) with stereo panning and distance falloff. Menu buttons play a short stone click. Files live in `public/sounds` (built with `scripts/sounds.py`).
- **Held items**: first-person pose follows Minecraft's ItemRenderer (flat items extruded 1/16 thick, tilted like the original; blocks as small cubes at the lower right) with the same swing animation.
- **Sky**: 20-minute day/night cycle, sun, moon, stars, flat world-fixed drifting clouds.
- **Inventory**: original Beta-style GUI with a live 3D character that follows the mouse; creative palette with scrolling.

## Changelog 1.0.1
- Flowing water & lava (Minecraft-like spread, infinite water sources, water+lava -> obsidian/cobblestone), buckets (3 iron ingots, V-shape).
- Torches can be placed on walls; cactus / sugar cane columns break and drop correctly; leaves drop sticks & apples and decay after the tree is cut.
- Animals and monsters drop loot (also in creative); inventory: take/put/drop items (click outside the window, Q over a slot), creative tab with the full inventory.
- New pig and zombie sounds, softer punch sound. Background music (`public/music/theme.mp3`) with its own volume slider.
- Phones: resolution slider, FPS limit, automatic performance (dynamic resolution), "Phone (fast)" preset, fullscreen + landscape lock, rotate hint, mine/place buttons, button size, touch look speed, vibration.
- "What's new" screen (`src/changelog.ts`). Creative mode starts with an empty inventory. Helmets are visible (online and in the inventory).
- Windows 7 / old browsers: ES2019 build + polyfills, clear error screen. Russia: API on the same domain with mirror fallback (see `../selfhost/README-RU.md`).

## Controls
WASD move, Space jump, Shift sneak, W×2 sprint, E inventory, 1-9 / wheel hotbar, LMB mine/attack, RMB place/use/eat,
Shift+RMB place against a table/chest/furnace, RMB on TNT with flint & steel = light fuse, hold RMB with a bow = shoot, RMB on bed = sleep, RMB on villager = trade window, RMB on door = open/close, Q drop item, F3 debug, Esc pause.

## Saves
Worlds are stored in `localStorage` under the key `betacraft.save.v2` (autosave every 10 s and on tab close). The key never changes between updates; new fields (food, bed) get defaults on load. Villages only appear in chunks that haven't been edited/saved yet, so old worlds get them in unexplored areas.

## Hosting
Vercel (free, no own domain): `vercel.json` proxies `/api/*` to the Cloudflare API. Players in Russian time zones (or after a failed direct
WebSocket) connect through the HTTP relay `/api/rt/*` (Server-Sent Events down, POST up, worker class `Relay`), so the browser only talks
to `*.vercel.app` — Russian providers throttle Cloudflare (`*.workers.dev`), not Vercel. Force a mode with
`localStorage['cubemoor.transport'] = 'relay' | 'direct' | 'auto'`. Deploy: `npm run build && cp vercel.json dist/ && cd dist && vercel deploy --prod`.
Own domain (most robust): one own domain with `../selfhost` (Caddy + game + API). `VITE_API_URL` accepts a comma list (`same-origin,https://...workers.dev`); the game tries them in order.

## Credits / licences
(Credits are kept here and in `public/*LICENSE.txt` instead of on the title screen.)
- Block, item, tool, flower, wool, furnace, chest textures: **Minetest Game** (minetest/minetest_game), CC BY-SA 3.0 — see `public/TEXTURES-LICENSE.txt`.
- Armor icons, worn-armor overlays and the player skin: **minetest-mods/3d_armor** and Minetest `player_api`, CC BY-SA 3.0.
- Bed and door textures: Minetest Game `beds` / `doors` mods, CC BY-SA 3.0. Farmland, wet farmland and explosion sprites are generated procedurally (Mojang assets are proprietary and are not copied).
- Sounds: VoxeLibre / Minetest Game free sound set — see `public/SOUNDS-LICENSE.txt`. Minecraft's own audio is proprietary and not used.
- Atlas is assembled by `scripts/atlas.py`. Mob skins are drawn procedurally in `src/models.ts`.
- Font: VT323 (SIL OFL) via @fontsource/vt323.

## Multiplayer (beta)

Title screen → **Multiplayer** → nickname, server address and port → **Done**.
The shared Online Beta server runs on the Cloudflare Worker in `../worker`
(one Durable Object per server: players, chat, world edits are stored there).
Build with `VITE_API_URL=https://<worker>.workers.dev` (and optionally `VITE_PANEL_URL`).

Beta limitations: mobs, chests/furnaces and dropped items are not synced; inventory is local; no sleeping.
