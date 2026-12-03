import * as THREE from "three";

const CONFIG = {
  WORLD_X: 18,
  WORLD_Z: 18,
  MAX_HEIGHT: 5,
  SEED: 20261120,
  LOOK_SENSITIVITY: 0.006, // How far the view turns for each dragged pixel.
  TURN_SPEED: 1.8, // Keyboard turn speed in radians per second.
  MAX_PITCH: 0.72, // Highest and lowest vertical look angle.
  PLAYER_EYE_HEIGHT: 1.65,
  GRAVITY: 18,
  MAX_FALL_SPEED: 20,
  CAMERA: { x: 9, y: 4.6, z: 1.5, lookX: 9, lookY: 1.2, lookZ: 8 },
};

const BLOCK_COLORS = {
  grass: "#72c45a",
  dirt: "#b8784a",
  stone: "#aebcc0",
  water: "#55bdd7",
  wood: "#d08a4b",
};

const state = { voxels: new Map(), scene: null, camera: null, renderer: null, keys: new Set(), yaw: 0, pitch: -0.45, dragging: false, lastPointer: null, gameUnlocked: false, lesson: null, verticalSpeed: 0 };
const canvas = document.getElementById("terrain-canvas");
const learningPanel = document.getElementById("learning-panel");
const learningForm = document.getElementById("learning-form");
const lessonCard = document.getElementById("lesson-card");

function key(x, y, z) { return `${x},${y},${z}`; }
function setVoxel(x, y, z, type) { state.voxels.set(key(x, y, z), type); }

function seededNoise(x, z) {
  const value = Math.sin((x + CONFIG.SEED) * 12.9898 + (z - CONFIG.SEED) * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function terrainHeight(x, z) {
  const waves = Math.sin((x + CONFIG.SEED * .001) * .62) + Math.cos((z - CONFIG.SEED * .001) * .57);
  return Math.max(1, Math.min(CONFIG.MAX_HEIGHT - 1, 2 + Math.round(waves * .48 + (seededNoise(x, z) - .5) * .8)));
}

function generateTerrain() {
  state.voxels.clear();
  for (let x = 0; x < CONFIG.WORLD_X; x += 1) {
    for (let z = 0; z < CONFIG.WORLD_Z; z += 1) {
      const height = terrainHeight(x, z);
      const basin = height === 1 && Math.sin(x * .8) + Math.cos(z * .7) < -.35;
      if (basin) {
        setVoxel(x, 0, z, "dirt");
        setVoxel(x, 1, z, "water");
        continue;
      }
      for (let y = 0; y < height; y += 1) {
        setVoxel(x, y, z, y === height - 1 ? "grass" : y === height - 2 ? "dirt" : "stone");
      }
      const tree = height >= 2 && seededNoise(x + 17, z - 11) > .86 && x > 1 && z > 1 && x < CONFIG.WORLD_X - 2 && z < CONFIG.WORLD_Z - 2;
      if (tree) {
        setVoxel(x, height, z, "wood");
        setVoxel(x, height + 1, z, "wood");
        setVoxel(x, height + 1, z + 1, "grass");
        setVoxel(x + 1, height + 1, z, "grass");
      }
    }
  }
}

function createBlockTexture(type) {
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 32;
  textureCanvas.height = 32;
  const context = textureCanvas.getContext("2d");
  context.fillStyle = BLOCK_COLORS[type];
  context.fillRect(0, 0, 32, 32);
  context.fillStyle = type === "water" ? "rgba(225,255,255,.28)" : "rgba(30,50,35,.2)";
  if (type === "water") {
    for (let y = 4; y < 32; y += 8) context.fillRect(0, y, 32, 2);
  } else if (type === "wood") {
    for (let x = 3; x < 32; x += 8) context.fillRect(x, 0, 2, 32);
  } else {
    for (let x = 3; x < 32; x += 8) {
      for (let y = 3; y < 32; y += 8) context.fillRect(x, y, 3, 3);
    }
  }
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

function addSun(scene) {
  const sunCanvas = document.createElement("canvas");
  sunCanvas.width = 64;
  sunCanvas.height = 64;
  const context = sunCanvas.getContext("2d");
  context.fillStyle = "#fff0a9";
  context.shadowColor = "#fff0a9";
  context.shadowBlur = 12;
  context.beginPath();
  context.arc(32, 32, 20, 0, Math.PI * 2);
  context.fill();
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sunCanvas), transparent: true }));
  sun.position.set(5, 9, 11);
  sun.scale.set(3, 3, 1);
  scene.add(sun);
}

function buildScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#7bcbe0");
  scene.fog = new THREE.Fog("#bce6d9", 16, 38);
  scene.add(new THREE.HemisphereLight("#e8fbff", "#487143", 2.2));
  const sunlight = new THREE.DirectionalLight("#fff4ca", 3.2);
  sunlight.position.set(-8, 14, -10);
  scene.add(sunlight);
  addSun(scene);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const blocksByType = new Map(Object.keys(BLOCK_COLORS).map((type) => [type, []]));
  state.voxels.forEach((type, location) => {
    const [x, y, z] = location.split(",").map(Number);
    blocksByType.get(type).push({ x, y, z });
  });
  blocksByType.forEach((blocks, type) => {
    if (!blocks.length) return;
    const material = new THREE.MeshLambertMaterial({ map: createBlockTexture(type) });
    const mesh = new THREE.InstancedMesh(geometry, material, blocks.length);
    blocks.forEach((block, index) => {
      const matrix = new THREE.Matrix4();
      matrix.setPosition(block.x, block.y + .5, block.z);
      mesh.setMatrixAt(index, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  });
  return scene;
}

function resize() {
  const bounds = canvas.getBoundingClientRect();
  state.camera.aspect = bounds.width / bounds.height;
  state.camera.updateProjectionMatrix();
  state.renderer.setSize(bounds.width, bounds.height, false);
  state.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  state.renderer.render(state.scene, state.camera);
}

function applyCameraLook() {
  const distance = 7;
  const target = {
    x: state.camera.position.x + Math.sin(state.yaw) * distance,
    y: state.camera.position.y + Math.sin(state.pitch) * distance,
    z: state.camera.position.z + Math.cos(state.yaw) * distance,
  };
  state.camera.lookAt(target.x, target.y, target.z);
}

function moveCamera(direction, amount) {
  if (!state.gameUnlocked) return;
  const nextX = state.camera.position.x + direction.x * amount;
  const nextZ = state.camera.position.z + direction.z * amount;
  if (nextX < 1 || nextX > CONFIG.WORLD_X - 2 || nextZ < 1 || nextZ > CONFIG.WORLD_Z - 2) return;
  state.camera.position.x = nextX;
  state.camera.position.z = nextZ;
  applyCameraLook();
}

function groundHeightAt(x, z) {
  const columnX = Math.floor(x);
  const columnZ = Math.floor(z);
  let highestBlock = -1;
  for (const location of state.voxels.keys()) {
    const [blockX, blockY, blockZ] = location.split(",").map(Number);
    if (blockX === columnX && blockZ === columnZ) highestBlock = Math.max(highestBlock, blockY);
  }
  return highestBlock < 0 ? null : highestBlock + 1 + CONFIG.PLAYER_EYE_HEIGHT;
}

function applyGravity(delta) {
  if (!state.gameUnlocked) {
    state.verticalSpeed = 0;
    return;
  }
  const groundY = groundHeightAt(state.camera.position.x, state.camera.position.z);
  if (groundY === null) return;
  if (state.camera.position.y <= groundY) {
    state.camera.position.y = groundY;
    state.verticalSpeed = 0;
    return;
  }
  state.verticalSpeed = Math.max(-CONFIG.MAX_FALL_SPEED, state.verticalSpeed - CONFIG.GRAVITY * delta);
  state.camera.position.y = Math.max(groundY, state.camera.position.y + state.verticalSpeed * delta);
  if (state.camera.position.y === groundY) state.verticalSpeed = 0;
  applyCameraLook();
}

function updateMovement(delta) {
  if (!state.gameUnlocked) return;
  const speed = 4 * delta;
  const forward = { x: Math.sin(state.yaw), z: Math.cos(state.yaw) };
  const right = { x: Math.cos(state.yaw), z: -Math.sin(state.yaw) };
  if (state.keys.has("w") || state.keys.has("arrowup")) moveCamera(forward, speed);
  if (state.keys.has("s") || state.keys.has("arrowdown")) moveCamera({ x: -forward.x, z: -forward.z }, speed);
  if (state.keys.has("a") || state.keys.has("arrowleft")) moveCamera(right, speed);
  if (state.keys.has("d") || state.keys.has("arrowright")) moveCamera({ x: -right.x, z: -right.z }, speed);
  if (state.keys.has("q")) { state.yaw += CONFIG.TURN_SPEED * delta; applyCameraLook(); }
  if (state.keys.has("e")) { state.yaw -= CONFIG.TURN_SPEED * delta; applyCameraLook(); }
}

let previousTime = performance.now();
function animate(time) {
  const delta = Math.min(.05, (time - previousTime) / 1000);
  previousTime = time;
  updateMovement(delta);
  applyGravity(delta);
  state.renderer.render(state.scene, state.camera);
  requestAnimationFrame(animate);
}

generateTerrain();
state.scene = buildScene();
state.camera = new THREE.PerspectiveCamera(64, 1, .1, 100);
state.camera.position.set(CONFIG.CAMERA.x, CONFIG.CAMERA.y, CONFIG.CAMERA.z);
applyCameraLook();
state.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
state.renderer.outputColorSpace = THREE.SRGBColorSpace;
document.getElementById("world-seed").textContent = `SEED ${CONFIG.SEED} · THREE.JS VOXELS`;
window.addEventListener("resize", resize);
resize();
document.addEventListener("keydown", (event) => {
  if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName) || event.target.isContentEditable) return;
  const keyName = event.key.toLowerCase();
  if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(keyName)) {
    event.preventDefault();
    state.keys.add(keyName);
  }
});
document.addEventListener("keyup", (event) => state.keys.delete(event.key.toLowerCase()));
canvas.addEventListener("pointerdown", (event) => {
  if (!state.gameUnlocked) return;
  state.dragging = true;
  state.lastPointer = { x: event.clientX, y: event.clientY };
  canvas.classList.add("dragging");
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener("pointermove", (event) => {
  if (!state.gameUnlocked || !state.dragging || !state.lastPointer) return;
  const deltaX = event.clientX - state.lastPointer.x;
  const deltaY = event.clientY - state.lastPointer.y;
  state.lastPointer = { x: event.clientX, y: event.clientY };
  state.yaw -= deltaX * CONFIG.LOOK_SENSITIVITY;
  state.pitch = Math.max(-CONFIG.MAX_PITCH, Math.min(CONFIG.MAX_PITCH, state.pitch - deltaY * CONFIG.LOOK_SENSITIVITY));
  applyCameraLook();
});
function stopLooking(event) {
  state.dragging = false;
  state.lastPointer = null;
  canvas.classList.remove("dragging");
  if (event && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
}
canvas.addEventListener("pointerup", stopLooking);
canvas.addEventListener("pointercancel", stopLooking);
document.querySelectorAll("[data-move]").forEach((button) => {
  button.addEventListener("pointerdown", (event) => { event.preventDefault(); if (state.gameUnlocked) moveCamera(JSON.parse(button.dataset.move), .65); });
});

function showLearningError(message) {
  document.getElementById("learning-status").textContent = message || "The AI could not answer. Check the internet and try again.";
}

function showLesson(lesson) {
  state.lesson = lesson;
  document.getElementById("lesson-title").textContent = lesson.quest || "Your learning quest";
  document.getElementById("lesson-text").textContent = lesson.lesson || "Read this short idea, then answer the quest below.";
  document.getElementById("lesson-question").textContent = lesson.question;
  const choices = document.getElementById("lesson-choices");
  choices.innerHTML = "";
  lesson.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lesson-choice";
    button.textContent = choice;
    button.addEventListener("click", () => answerLesson(index));
    choices.appendChild(button);
  });
  lessonCard.classList.remove("hidden");
}

function answerLesson(index) {
  if (!state.lesson || state.gameUnlocked) return;
  const feedback = document.getElementById("learning-feedback");
  if (index !== state.lesson.answerIndex) {
    feedback.textContent = "Not quite yet. Try another answer.";
    feedback.className = "learning-feedback wrong";
    return;
  }
  state.gameUnlocked = true;
  feedback.textContent = "Correct! The valley is unlocked. Use WASD, Q/E, or drag to explore.";
  feedback.className = "learning-feedback correct";
  document.getElementById("world-seed").textContent = `SUBJECT: ${document.getElementById("subject-input").value.trim()} · LEARNED`;
  learningPanel.classList.add("hidden");
}

learningForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const subject = document.getElementById("subject-input").value.trim();
  if (!subject) return;
  const askButton = document.getElementById("ask-button");
  askButton.disabled = true;
  document.getElementById("learning-status").textContent = "Thinking…";
  document.getElementById("learning-feedback").textContent = "";
  try {
    const response = await fetch("/api/learn", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || "The AI could not answer. Check the internet and try again.");
    document.getElementById("learning-status").textContent = "Read the lesson and answer the quest to unlock the valley.";
    showLesson(data);
  } catch (error) {
    showLearningError(error.message);
  } finally {
    askButton.disabled = false;
  }
});
requestAnimationFrame(animate);
