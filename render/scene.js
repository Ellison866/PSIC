import * as THREE from "three";

function createBlockTexture(type, blockColors, textures = {}) {
  const custom = textures[type];
  if (custom) {
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = 16;
    textureCanvas.height = 16;
    const context = textureCanvas.getContext("2d");
    custom.map.forEach((row, y) => [...row].forEach((paletteIndex, x) => {
      context.fillStyle = custom.palette[parseInt(paletteIndex, 16)];
      context.fillRect(x, y, 1, 1);
    }));
    const texture = new THREE.CanvasTexture(textureCanvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    return texture;
  }
  const textureCanvas = document.createElement("canvas");
  textureCanvas.width = 32;
  textureCanvas.height = 32;
  const context = textureCanvas.getContext("2d");
  context.fillStyle = blockColors[type];
  context.fillRect(0, 0, 32, 32);
  context.fillStyle = type === "water" ? "rgba(225,255,255,.28)" : "rgba(30,50,35,.2)";
  if (type === "gold") {
    const goldPixels = ["#d39d0b", "#e7b91a", "#f6d43b", "#ffe978", "#c38e0a"];
    for (let y = 0; y < 32; y += 4) {
      for (let x = 0; x < 32; x += 4) {
        const paletteIndex = ((x * 7 + y * 11) % goldPixels.length);
        context.fillStyle = goldPixels[paletteIndex];
        context.fillRect(x, y, 4, 4);
      }
    }
    context.fillStyle = "#fff3a3";
    context.fillRect(4, 4, 8, 4);
    context.fillRect(20, 12, 8, 4);
    context.fillStyle = "rgba(151, 103, 4, .42)";
    context.fillRect(0, 28, 32, 4);
    context.fillRect(28, 0, 4, 32);
  } else if (type === "water") for (let y = 4; y < 32; y += 8) context.fillRect(0, y, 32, 2);
  else if (type === "wood") for (let x = 3; x < 32; x += 8) context.fillRect(x, 0, 2, 32);
  else for (let x = 3; x < 32; x += 8) for (let y = 3; y < 32; y += 8) context.fillRect(x, y, 3, 3);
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

export function createScene({ voxels, blockColors, theme, textures = {} }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.sky);
  scene.fog = new THREE.Fog(theme.fog, 16, 38);
  scene.add(new THREE.HemisphereLight("#e8fbff", "#487143", 2.2));
  const sunlight = new THREE.DirectionalLight("#fff4ca", 3.2);
  sunlight.position.set(-8, 14, -10);
  scene.add(sunlight);
  addSun(scene);
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const blocksByType = new Map(Object.keys(blockColors).map((type) => [type, []]));
  voxels.forEach((type, location) => {
    const [x, y, z] = location.split(",").map(Number);
    if (blocksByType.has(type)) blocksByType.get(type).push({ x, y, z });
  });
  blocksByType.forEach((blocks, type) => {
    if (!blocks.length) return;
    const material = new THREE.MeshLambertMaterial({ map: createBlockTexture(type, blockColors, textures) });
    const mesh = new THREE.InstancedMesh(geometry, material, blocks.length);
    mesh.userData.blockType = type;
    mesh.userData.blockLocations = blocks.map((block) => `${block.x},${block.y},${block.z}`);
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

export function resizeScene({ canvas, camera, renderer, scene }) {
  const bounds = canvas.getBoundingClientRect();
  camera.aspect = bounds.width / bounds.height;
  camera.updateProjectionMatrix();
  renderer.setSize(bounds.width, bounds.height, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.render(scene, camera);
}
