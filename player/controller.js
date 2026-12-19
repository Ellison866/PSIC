import * as THREE from "three";

export function createPlayerController({ camera, canvas, voxels, config, isUnlocked, getScene, getMobs, getFoodDrops, getWeapons, onGoldenBlockHit, onBlockMined, onMobHit, onFoodHit, onCampfireHit, onWeaponHit }) {
  const input = { keys: new Set(), yaw: 0, pitch: -.45, verticalSpeed: 0, jumpQueued: false, onGround: false, dragging: false, lastPointer: null };
  const radius = config.PLAYER_RADIUS;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  function applyCameraLook() {
    const distance = 7;
    camera.lookAt(camera.position.x + Math.sin(input.yaw) * distance, camera.position.y + Math.sin(input.pitch) * distance, camera.position.z + Math.cos(input.yaw) * distance);
  }
  function hasBlock(x, y, z) { return voxels.has(`${x},${y},${z}`); }

  function collidesAt(x, eyeY, z) {
    const bottom = eyeY - config.PLAYER_EYE_HEIGHT;
    const top = bottom + config.PLAYER_HEIGHT;
    for (let blockX = Math.floor(x - radius); blockX <= Math.floor(x + radius); blockX += 1) {
      for (let blockZ = Math.floor(z - radius); blockZ <= Math.floor(z + radius); blockZ += 1) {
        for (let blockY = Math.floor(bottom); blockY <= Math.floor(top); blockY += 1) {
          if (hasBlock(blockX, blockY, blockZ)) return true;
        }
      }
    }
    return false;
  }

  function groundHeightAt(x, z) {
    let highestBlock = -1;
    for (let blockX = Math.floor(x - radius); blockX <= Math.floor(x + radius); blockX += 1) {
      for (let blockZ = Math.floor(z - radius); blockZ <= Math.floor(z + radius); blockZ += 1) {
        for (const location of voxels.keys()) {
          const [voxelX, voxelY, voxelZ] = location.split(",").map(Number);
          if (voxelX === blockX && voxelZ === blockZ) highestBlock = Math.max(highestBlock, voxelY);
        }
      }
    }
    return highestBlock < 0 ? null : highestBlock + 1 + config.PLAYER_EYE_HEIGHT;
  }
  function move(direction, amount) {
    if (!isUnlocked()) return;
    const nextX = camera.position.x + direction.x * amount;
    const nextZ = camera.position.z + direction.z * amount;
    if (nextX >= 1 && nextX <= config.WORLD_X - 2 && !collidesAt(nextX, camera.position.y, camera.position.z)) camera.position.x = nextX;
    if (nextZ >= 1 && nextZ <= config.WORLD_Z - 2 && !collidesAt(camera.position.x, camera.position.y, nextZ)) camera.position.z = nextZ;
    applyCameraLook();
  }

  function jump() {
    if (isUnlocked() && input.onGround) {
      input.jumpQueued = false;
      input.onGround = false;
      input.verticalSpeed = config.JUMP_SPEED;
    }
  }
  function update(delta) {
    if (!isUnlocked()) { input.verticalSpeed = 0; return; }
    const speed = 4 * delta;
    const forward = { x: Math.sin(input.yaw), z: Math.cos(input.yaw) };
    const right = { x: Math.cos(input.yaw), z: -Math.sin(input.yaw) };
    if (input.keys.has("w") || input.keys.has("arrowup")) move(forward, speed);
    if (input.keys.has("s") || input.keys.has("arrowdown")) move({ x: -forward.x, z: -forward.z }, speed);
    if (input.keys.has("a") || input.keys.has("arrowleft")) move(right, speed);
    if (input.keys.has("d") || input.keys.has("arrowright")) move({ x: -right.x, z: -right.z }, speed);
    if (input.keys.has("q")) { input.yaw += config.TURN_SPEED * delta; applyCameraLook(); }
    if (input.keys.has("e")) { input.yaw -= config.TURN_SPEED * delta; applyCameraLook(); }
    if (input.jumpQueued) jump();
    const groundY = groundHeightAt(camera.position.x, camera.position.z);
    if (groundY === null) return;
    input.verticalSpeed = Math.max(-config.MAX_FALL_SPEED, input.verticalSpeed - config.GRAVITY * delta);
    const nextY = camera.position.y + input.verticalSpeed * delta;
    if (input.verticalSpeed <= 0 && nextY <= groundY) {
      camera.position.y = groundY;
      input.verticalSpeed = 0;
      input.onGround = true;
    } else if (input.verticalSpeed > 0 && collidesAt(camera.position.x, nextY, camera.position.z)) {
      input.verticalSpeed = 0;
    } else {
      camera.position.y = nextY;
      input.onGround = false;
    }
    applyCameraLook();
  }
  function onKeyDown(event) {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName) || event.target.isContentEditable) return;
    if (event.code === "Space") { event.preventDefault(); if (!event.repeat) input.jumpQueued = true; return; }
    const keyName = event.key.toLowerCase();
    if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(keyName)) { event.preventDefault(); input.keys.add(keyName); }
  }
  function onKeyUp(event) { input.keys.delete(event.key.toLowerCase()); }
  function onPointerDown(event) {
    if (!isUnlocked()) return;
    input.dragging = true;
    input.lastPointer = { x: event.clientX, y: event.clientY };
    canvas.classList.add("dragging");
    canvas.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event) {
    if (!isUnlocked()) return;
    const locked = document.pointerLockElement === canvas;
    if (!locked && (!input.dragging || !input.lastPointer)) return;
    const deltaX = locked ? event.movementX : event.clientX - input.lastPointer.x;
    const deltaY = locked ? event.movementY : event.clientY - input.lastPointer.y;
    if (!locked) input.lastPointer = { x: event.clientX, y: event.clientY };
    input.yaw -= deltaX * config.LOOK_SENSITIVITY;
    input.pitch = Math.max(-config.MAX_PITCH, Math.min(config.MAX_PITCH, input.pitch - deltaY * config.LOOK_SENSITIVITY));
    applyCameraLook();
  }
  function stopLooking(event) {
    input.dragging = false;
    input.lastPointer = null;
    canvas.classList.remove("dragging");
    if (event && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  }
  function onCanvasTap(event) {
    if (!isUnlocked() || !getScene) return;
    if (document.pointerLockElement !== canvas && canvas.requestPointerLock) canvas.requestPointerLock();
    const bounds = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - bounds.left) / bounds.width) * 2 - 1;
    pointer.y = -((event.clientY - bounds.top) / bounds.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(getScene().children, true).find((entry) => entry.object.userData.blockType || entry.object.userData.mobIndex !== undefined || entry.object.userData.foodIndex !== undefined || entry.object.userData.campfireIndex !== undefined || entry.object.userData.weaponIndex !== undefined);
    if (!hit) return;
    if (hit.object.userData.weaponIndex !== undefined) {
      if (onWeaponHit && getWeapons) onWeaponHit(hit.object.userData.weaponIndex);
      return;
    }
    if (hit.object.userData.campfireIndex !== undefined) {
      if (onCampfireHit) onCampfireHit(hit.object.userData.campfireIndex);
      return;
    }
    if (hit.object.userData.foodIndex !== undefined) {
      if (onFoodHit && getFoodDrops) onFoodHit(hit.object.userData.foodIndex);
      return;
    }
    if (hit.object.userData.mobIndex !== undefined) {
      if (onMobHit && getMobs) onMobHit(hit.object.userData.mobIndex);
      return;
    }
    if (hit.object.userData.blockType === "gold") {
      if (onGoldenBlockHit) onGoldenBlockHit();
      return;
    }
    const location = hit.object.userData.blockLocations?.[hit.instanceId];
    if (location && onBlockMined) onBlockMined(location, hit.object.userData.blockType);
  }
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("click", onCanvasTap);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", stopLooking);
  canvas.addEventListener("pointercancel", stopLooking);
  document.querySelectorAll("[data-move]").forEach((button) => button.addEventListener("pointerdown", (event) => { event.preventDefault(); move(JSON.parse(button.dataset.move), .65); }));
  document.querySelector("[data-jump]")?.addEventListener("pointerdown", (event) => { event.preventDefault(); input.jumpQueued = true; });
  return { update, applyCameraLook };
}
