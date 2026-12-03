export function createPlayerController({ camera, canvas, voxels, config, isUnlocked }) {
  const input = { keys: new Set(), yaw: 0, pitch: -.45, verticalSpeed: 0, dragging: false, lastPointer: null };
  function applyCameraLook() {
    const distance = 7;
    camera.lookAt(camera.position.x + Math.sin(input.yaw) * distance, camera.position.y + Math.sin(input.pitch) * distance, camera.position.z + Math.cos(input.yaw) * distance);
  }
  function groundHeightAt(x, z) {
    const columnX = Math.floor(x);
    const columnZ = Math.floor(z);
    let highestBlock = -1;
    for (const location of voxels.keys()) {
      const [blockX, blockY, blockZ] = location.split(",").map(Number);
      if (blockX === columnX && blockZ === columnZ) highestBlock = Math.max(highestBlock, blockY);
    }
    return highestBlock < 0 ? null : highestBlock + 1 + config.PLAYER_EYE_HEIGHT;
  }
  function move(direction, amount) {
    if (!isUnlocked()) return;
    const nextX = camera.position.x + direction.x * amount;
    const nextZ = camera.position.z + direction.z * amount;
    if (nextX < 1 || nextX > config.WORLD_X - 2 || nextZ < 1 || nextZ > config.WORLD_Z - 2) return;
    camera.position.x = nextX;
    camera.position.z = nextZ;
    applyCameraLook();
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
    const groundY = groundHeightAt(camera.position.x, camera.position.z);
    if (groundY === null) return;
    if (camera.position.y <= groundY) { camera.position.y = groundY; input.verticalSpeed = 0; return; }
    input.verticalSpeed = Math.max(-config.MAX_FALL_SPEED, input.verticalSpeed - config.GRAVITY * delta);
    camera.position.y = Math.max(groundY, camera.position.y + input.verticalSpeed * delta);
    if (camera.position.y === groundY) input.verticalSpeed = 0;
    applyCameraLook();
  }
  function onKeyDown(event) {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName) || event.target.isContentEditable) return;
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
    if (!isUnlocked() || !input.dragging || !input.lastPointer) return;
    const deltaX = event.clientX - input.lastPointer.x;
    const deltaY = event.clientY - input.lastPointer.y;
    input.lastPointer = { x: event.clientX, y: event.clientY };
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
  document.addEventListener("keydown", onKeyDown);
  document.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", stopLooking);
  canvas.addEventListener("pointercancel", stopLooking);
  document.querySelectorAll("[data-move]").forEach((button) => button.addEventListener("pointerdown", (event) => { event.preventDefault(); move(JSON.parse(button.dataset.move), .65); }));
  return { update, applyCameraLook };
}
