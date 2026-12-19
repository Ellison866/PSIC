import * as THREE from "three";
import { BLOCK_COLORS, WORLD_THEMES, generateTerrain } from "./world/terrain.js";
import { createScene, resizeScene } from "./render/scene.js";
import { createMobRenderer } from "./render/mobs.js";
import { createPlayerController } from "./player/controller.js";
import { createLessonController } from "./learning/lesson-ui.js";
import { createMobWorld } from "./world/mobs.js";
import { createInventory } from "./inventory.js";

const CONFIG = {
  WORLD_X: 18, WORLD_Z: 18, MAX_HEIGHT: 5, SEED: 20261120,
  LOOK_SENSITIVITY: 0.006, TURN_SPEED: 1.8, MAX_PITCH: 0.72,
  PLAYER_EYE_HEIGHT: 1.65, PLAYER_HEIGHT: 1.8, PLAYER_RADIUS: .3, JUMP_SPEED: 8, GRAVITY: 18, MAX_FALL_SPEED: 20,
  CAMERA: { x: 9, y: 4.6, z: 1.5 },
};

const state = { voxels: new Map(), mined: new Set(), scene: null, camera: null, renderer: null, gameUnlocked: false, lesson: null, mod: null, mobSpecs: [], goldenRound: 0, goldenCount: 0, goldenTarget: null, minedCount: 0, playerHealth: 5, maxHealth: 5, inventory: { wood: 0, spark: 0, meat: 0, weapons: [] }, heldWeapon: null, campfires: [] };
const canvas = document.getElementById("terrain-canvas");
let player;
const mobWorld = createMobWorld({ voxels: state.voxels, config: CONFIG, getSpecs: () => state.mobSpecs });
const mobRenderer = createMobRenderer({ mobWorld, getCampfires: () => state.campfires });
let inventoryUI;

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

function placeGoldenBlock() {
  const candidates = [];
  state.voxels.forEach((type, location) => {
    if (type !== "grass") return;
    const [x, y, z] = location.split(",").map(Number);
    if (x > 1 && x < CONFIG.WORLD_X - 2 && z > 1 && z < CONFIG.WORLD_Z - 2) candidates.push({ x, y: y + 1, z });
  });
  if (!candidates.length) return;
  const nearby = state.camera ? candidates.filter((candidate) => Math.abs(candidate.x - state.camera.position.x) < 5 && candidate.z > state.camera.position.z + 3 && candidate.z < state.camera.position.z + 12) : [];
  const choices = nearby.length ? nearby : candidates;
  const choice = choices[state.goldenRound % choices.length];
  state.goldenTarget = choice;
  state.voxels.set(`${choice.x},${choice.y},${choice.z}`, "gold");
}

function collectGoldenBlock() {
  state.goldenCount += 1;
  state.goldenRound += 1;
  state.inventory.spark += 1;
  rebuildWorld();
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = `SPARKS: ${state.inventory.spark} · GOLD BLOCKS: ${state.goldenCount}`;
}

function mineBlock(location, type) {
  if (!state.voxels.has(location)) return;
  state.mined.add(location);
  state.minedCount += 1;
  rebuildWorld();
  if (type === "wood") state.inventory.wood += 1;
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = `WOOD: ${state.inventory.wood}/3 · SPARK: ${state.inventory.spark}/1`;
}

function craftCampfire() {
  if (!state.gameUnlocked) return;
  if (state.inventory.wood < 3 || state.inventory.spark < 1) {
    document.getElementById("world-seed").textContent = `CAMPFIRE NEEDS 3 WOOD + 1 SPARK · HAVE ${state.inventory.wood} WOOD + ${state.inventory.spark} SPARK`;
    return;
  }
  state.inventory.wood -= 3;
  state.inventory.spark -= 1;
  state.campfires.push({ x: state.camera.position.x, y: state.camera.position.y - CONFIG.PLAYER_EYE_HEIGHT, z: state.camera.position.z });
  mobRenderer.attach(state.scene);
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = `CAMPFIRE ${state.campfires.length} BUILT · BRING FOOD CLOSE TO COOK IT`;
}

function digCampfire(index) {
  if (!state.campfires[index]) return;
  state.campfires.splice(index, 1);
  state.inventory.wood += 3;
  state.inventory.spark += 1;
  mobRenderer.attach(state.scene);
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = `CAMPFIRE DUG UP · WOOD: ${state.inventory.wood} · SPARK: ${state.inventory.spark}`;
}

function animalHitPlayer(spec) {
  state.playerHealth = Math.max(0, state.playerHealth - 1);
  document.getElementById("world-seed").textContent = state.playerHealth > 0
    ? `HEALTH: ${state.playerHealth}/${state.maxHealth} · ${spec.name.toUpperCase()} ATTACKED`
    : "HEALTH: 0/5 · YOU FAINTED — PRESS SPACE TO KEEP GOING";
  if (state.playerHealth === 0) {
    state.playerHealth = state.maxHealth;
    state.camera.position.set(CONFIG.CAMERA.x, CONFIG.CAMERA.y, CONFIG.CAMERA.z);
    player?.applyCameraLook();
    document.getElementById("world-seed").textContent = `HEALTH: ${state.maxHealth}/${state.maxHealth} · YOU FAINTED AND RESPAWNED`;
  }
}

function hitAnimal(index) {
  const food = mobWorld.damage(index, state.heldWeapon?.damage || 1);
  if (food) {
    mobRenderer.attach(state.scene);
    document.getElementById("world-seed").textContent = "ANIMAL DEFEATED · FOOD DROPPED";
  } else {
    document.getElementById("world-seed").textContent = "ANIMAL HIT · HIT IT AGAIN";
  }
}

function interactFood(index) {
  const food = mobWorld.foodDrops[index];
  if (food && !food.cooked) {
    const nearCampfire = state.campfires.some((campfire) => Math.hypot(food.x - campfire.x, food.z - campfire.z) <= 2.5);
    if (!nearCampfire) {
      document.getElementById("world-seed").textContent = "FOOD IS RAW · BUILD A CAMPFIRE NEAR IT WITH C";
      return;
    }
    mobWorld.cookFood(index);
    mobRenderer.attach(state.scene);
    document.getElementById("world-seed").textContent = "FOOD COOKED · CLICK IT AGAIN TO EAT";
    return;
  }
  if (state.playerHealth >= state.maxHealth) {
    document.getElementById("world-seed").textContent = `HEALTH: ${state.playerHealth}/${state.maxHealth} · HEALTH IS FULL`;
    return;
  }
  if (!mobWorld.pickupFood(index)) return;
  state.inventory.meat += 1;
  mobRenderer.attach(state.scene);
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = `MEAT STORED · INVENTORY: ${state.inventory.meat}`;
}

function eatMeat() {
  if (!state.inventory.meat) return;
  if (state.playerHealth >= state.maxHealth) {
    document.getElementById("world-seed").textContent = `HEALTH: ${state.playerHealth}/${state.maxHealth} · HEALTH IS FULL`;
    return;
  }
  state.inventory.meat -= 1;
  state.playerHealth = Math.min(state.maxHealth, state.playerHealth + 2);
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = `ATE MEAT · HEALTH: ${state.playerHealth}/${state.maxHealth}`;
}

function dropMeat() {
  if (!state.inventory.meat) return;
  state.inventory.meat -= 1;
  mobWorld.dropFood({ x: state.camera.position.x, y: state.camera.position.y - CONFIG.PLAYER_EYE_HEIGHT + .35, z: state.camera.position.z });
  mobRenderer.attach(state.scene);
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = "MEAT DROPPED · COOK IT NEAR A CAMPFIRE";
}

function pickUpWeapon(index) {
  const weapon = mobWorld.pickupWeapon(index);
  if (!weapon) return;
  state.inventory.weapons.push(weapon);
  mobRenderer.attach(state.scene);
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = `${weapon.name.toUpperCase()} STORED · PRESS I TO EQUIP`;
}

function selectWeapon(index) {
  state.heldWeapon = state.inventory.weapons[index] || null;
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = state.heldWeapon ? `${state.heldWeapon.name.toUpperCase()} EQUIPPED` : "EMPTY HAND";
}

function clearWeapon() {
  state.heldWeapon = null;
  inventoryUI?.render();
  document.getElementById("world-seed").textContent = "EMPTY HAND";
}

function rebuildWorld() {
  generateTerrain({ voxels: state.voxels, config: CONFIG, mod: state.mod });
  state.mined.forEach((location) => state.voxels.delete(location));
  placeGoldenBlock();
  state.scene = createScene({ voxels: state.voxels, blockColors: BLOCK_COLORS, theme: activeTheme(), textures: state.mod?.textures });
  mobWorld.refresh();
  mobRenderer.attach(state.scene);
  resizeScene({ canvas, camera: state.camera, renderer: state.renderer, scene: state.scene });
}

function applyTopicMod(mod) {
  state.mod = mod;
  state.mobSpecs = mod.mobs?.length ? mod.mobs : [];
  CONFIG.SEED = mod.terrainSeed;
  Object.assign(BLOCK_COLORS, activeTheme().blocks);
  rebuildWorld();
  mobWorld.setSpecs();
  mobRenderer.attach(state.scene);
  player.applyCameraLook();
  document.getElementById("world-title").textContent = mod.worldName;
  document.getElementById("world-seed").textContent = `${mod.worldName.toUpperCase()} · GOLD BLOCK ACTIVE · ${mod.generationRules.structure.toUpperCase()}`;
}

state.camera = new THREE.PerspectiveCamera(64, 1, .1, 100);
state.camera.position.set(CONFIG.CAMERA.x, CONFIG.CAMERA.y, CONFIG.CAMERA.z);
state.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
state.renderer.outputColorSpace = THREE.SRGBColorSpace;
rebuildWorld();

player = createPlayerController({ camera: state.camera, canvas, voxels: state.voxels, config: CONFIG, isUnlocked: () => state.gameUnlocked, getScene: () => state.scene, getMobs: () => mobWorld.mobs, getFoodDrops: () => mobWorld.foodDrops, getWeapons: () => mobWorld.weaponDrops, onGoldenBlockHit: collectGoldenBlock, onBlockMined: mineBlock, onMobHit: hitAnimal, onFoodHit: interactFood, onCampfireHit: digCampfire, onWeaponHit: pickUpWeapon });
createLessonController({ state, onUnlock: applyTopicMod });
inventoryUI = createInventory({ state, onEatMeat: eatMeat, onDropMeat: dropMeat, onSelectWeapon: selectWeapon, onClearWeapon: clearWeapon });
document.getElementById("learning-form").addEventListener("submit", () => {
  document.getElementById("subject-input").value = "";
});
document.getElementById("world-seed").textContent = `WOOD: 0/3 · SPARK: 0/1 · PRESS C TO CRAFT A CAMPFIRE`;
document.getElementById("character-select").addEventListener("change", (event) => chooseCharacter(event.target.value));
document.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "c" && !["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName)) {
    event.preventDefault();
    craftCampfire();
  }
});
window.addEventListener("resize", () => resizeScene({ canvas, camera: state.camera, renderer: state.renderer, scene: state.scene }));

let previousTime = performance.now();
function animate(time) {
  const delta = Math.min(.05, (time - previousTime) / 1000);
  previousTime = time;
  player.update(delta);
  mobWorld.update(delta, state.gameUnlocked ? state.camera.position : null, animalHitPlayer);
  mobRenderer.update(time);
  state.renderer.render(state.scene, state.camera);
  requestAnimationFrame(animate);
}

requestAnimationFrame(animate);
