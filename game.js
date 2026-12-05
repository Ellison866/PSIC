import * as THREE from "three";
import { BLOCK_COLORS, WORLD_THEMES, generateTerrain } from "./world/terrain.js";
import { createScene, resizeScene } from "./render/scene.js";
import { createPlayerController } from "./player/controller.js";
import { createLessonController } from "./learning/lesson-ui.js";

const CONFIG = {
  WORLD_X: 18, WORLD_Z: 18, MAX_HEIGHT: 5, SEED: 20261120,
  LOOK_SENSITIVITY: 0.006, TURN_SPEED: 1.8, MAX_PITCH: 0.72,
  PLAYER_EYE_HEIGHT: 1.65, PLAYER_HEIGHT: 1.8, PLAYER_RADIUS: .3, JUMP_SPEED: 8, GRAVITY: 18, MAX_FALL_SPEED: 20,
  CAMERA: { x: 9, y: 4.6, z: 1.5 },
};

const state = { voxels: new Map(), scene: null, camera: null, renderer: null, gameUnlocked: false, lesson: null, mod: null };
const canvas = document.getElementById("terrain-canvas");
let player;

const CHARACTERS = {
  terra: { name: "Terra", motto: "“Learn boldly. Build thoughtfully.”" },
  ember: { name: "Ember", motto: "“Stay curious. Make something bright.”" },
  moss: { name: "Moss", motto: "“Grow patiently. Care for every corner.”" },
  sky: { name: "Sky", motto: "“Look higher. Wonder farther.”" },
  flint: { name: "Flint", motto: "“Try, test, and keep tinkering.”" },
  river: { name: "River", motto: "“Follow questions to new places.”" },
  nova: { name: "Nova", motto: "“Small sparks can light the way.”" },
};

function chooseCharacter(value) {
  const character = CHARACTERS[value] || CHARACTERS.terra;
  const card = document.querySelector(".player-character");
  card.dataset.character = value in CHARACTERS ? value : "terra";
  card.setAttribute("aria-label", `Player character ${character.name}`);
  card.querySelector(".character-name").textContent = character.name;
  card.querySelector(".character-motto").textContent = character.motto;
}

function activeTheme() { return WORLD_THEMES[state.mod?.theme] || WORLD_THEMES.meadow; }

function rebuildWorld() {
  generateTerrain({ voxels: state.voxels, config: CONFIG, mod: state.mod });
  state.scene = createScene({ voxels: state.voxels, blockColors: BLOCK_COLORS, theme: activeTheme(), textures: state.mod?.textures });
  resizeScene({ canvas, camera: state.camera, renderer: state.renderer, scene: state.scene });
}

function applyTopicMod(mod) {
  state.mod = mod;
  CONFIG.SEED = mod.terrainSeed;
  Object.assign(BLOCK_COLORS, activeTheme().blocks);
  rebuildWorld();
  player.applyCameraLook();
  document.getElementById("world-title").textContent = mod.worldName;
  document.getElementById("world-seed").textContent = `${mod.worldName.toUpperCase()} · ${mod.generationRules.structure.toUpperCase()} · ${mod.blockSet.join(", ").toUpperCase()}`;
}

state.camera = new THREE.PerspectiveCamera(64, 1, .1, 100);
state.camera.position.set(CONFIG.CAMERA.x, CONFIG.CAMERA.y, CONFIG.CAMERA.z);
state.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
state.renderer.outputColorSpace = THREE.SRGBColorSpace;
rebuildWorld();

player = createPlayerController({ camera: state.camera, canvas, voxels: state.voxels, config: CONFIG, isUnlocked: () => state.gameUnlocked });
createLessonController({ state, onUnlock: applyTopicMod });
document.getElementById("world-seed").textContent = `SEED ${CONFIG.SEED} · THREE.JS VOXELS`;
document.getElementById("character-select").addEventListener("change", (event) => chooseCharacter(event.target.value));
window.addEventListener("resize", () => resizeScene({ canvas, camera: state.camera, renderer: state.renderer, scene: state.scene }));

let previousTime = performance.now();
function animate(time) {
  const delta = Math.min(.05, (time - previousTime) / 1000);
  previousTime = time;
  player.update(delta);
  state.renderer.render(state.scene, state.camera);
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
