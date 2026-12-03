# Notes

The AI key comes from the server-only `getKey()` helper in `server/minddo-key.js`.

Only server code may call `getKey()`. Keep the MindDo token and returned AI key on the server; never send either one to the page or print them.

When OpenAI rejects a cached key, call `invalidateKey()` and let the next request fetch a fresh key.

The OpenAI model with “luna” in its name is `gpt-5.6-luna`.

## Run Mind Blocks

```text
node server/mind-blocks-server.js
```

Then open http://localhost:3000 in a browser.

## Version 1 status

1. Base block game — works. Start a quest, then tap a matching block or use arrow keys and Enter; the score increases.
2. Subject prompt — works. Type a subject on the start screen and choose Start quest.
3. AI adds the subject — works. The quest card shows the subject-based quest after the AI responds.
4. Questions as quests — works. Choose one of the three answers on the quest card.
5. Safe AI answers — works. The server sends the brief as instructions, keeps credentials private, runs on localhost, blocks `.env`, and shows a friendly error if the AI cannot answer.

## Maybe Later

Nothing yet.

## Next

Try the one-minute level with a few elementary subjects and collect feedback for the competition video.

The OpenAI model with “luna” in its name is `gpt-5.6-luna`.

## Minecraft-style world update

The game now uses a small 7x7 tile world with grass, dirt, stone, water, and wood blocks. The player moves with WASD or arrow keys, collects glowing target blocks, and sees collected blocks in a hotbar.

## 3D-style block world update

The world is now an original 11x11 isometric 3D-style scene. Players can mine with E/space, build with B, select inventory slots, craft stone from dirt and wood, and watch the scene switch between day and night during the level.

## Voxel rebuild

The client now stores blocks as true `x,y,z` voxel coordinates in a `Map` and renders visible cube faces on a canvas. The learning quest, timer, scoring, inventory, crafting, day/night cycle, and server-only AI flow remain part of the game.

## First-person view

The voxel canvas now uses a lightweight first-person raycast camera. W/S move, A/D and arrow keys turn, pointer dragging looks around, and tapping the view mines.

## Terrain generation

The world uses a repeatable seed to generate rolling hills, layered grass/dirt/stone, water basins, and original wood trees. The first-person renderer now finds the highest voxel in each terrain column and shows the seed in the game header.

The renderer also draws a terrain silhouette fallback when no ray hits are visible, preventing the scene from appearing as only a flat sky and ground.

The raycast begins beyond the player's own ground cell so the camera does not turn that cell into one giant flat wall.

## Current terrain prototype

The client game has been intentionally restarted to focus only on seeded terrain generation and textured voxel rendering. Movement, mining, placing, crafting, quests, and timers are deferred until the terrain view is solid. The server-side MindDo/OpenAI flow remains in place.

The terrain prototype now uses a fixed first-person raycast camera with a crosshair. There are intentionally no movement or block interaction controls in this pass.

The terrain renderer now uses Three.js `WebGLRenderer`, `PerspectiveCamera`, textured `BoxGeometry` instances, lighting, fog, and a fixed camera. The Three.js module is pinned in the page import map; movement and interactions remain intentionally deferred.

Movement is now enabled with WASD/arrow keys and a four-button touch pad. The camera keeps a fixed height and stays inside the generated terrain bounds.

The horizontal controls are mapped to match the screen: left/A moves left and right/D moves right.

Camera looking is now enabled with Q/E and mouse or touch dragging. Movement follows the direction the camera is facing.

## AI learning gate

The player now enters a subject, receives a short AI-generated lesson and question, and must answer correctly before the terrain controls unlock. The server sends the project brief as AI instructions and keeps the key private.

## Next plan: topic modding pathway

Create a safe Mind Blocks Mod format with `topic`, `worldName`, `lesson`, `quest`, `blockTheme`, and `terrainSeed`. The server will ask the AI for this structured data, validate it against an allowlist, and never run AI-generated code. The client will use the mod to rename the world, change terrain colors, create a repeatable topic-based world, and show the lesson and quest inside that world. Document the format in `MODDING.md`.

## Topic mod status

The topic mod pathway is implemented. A successful learning answer applies the AI-selected safe theme, topic-based terrain seed, and world name to the terrain. The format is documented in `MODDING.md`.

Mods can now add allowlisted special blocks and generation rules, such as apple blocks and apple groves for an apple topic.
