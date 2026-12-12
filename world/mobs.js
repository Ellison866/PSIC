const MOB_TYPES = ["mossling", "emberbug", "crystalpup"];

export function createMobWorld({ voxels, config }) {
  const mobs = [];

  function surfaceAt(x, z) {
    const columnX = Math.floor(x);
    const columnZ = Math.floor(z);
    let highest = -1;
    for (const [location, type] of voxels) {
      const [blockX, blockY, blockZ] = location.split(",").map(Number);
      if (blockX === columnX && blockZ === columnZ && type !== "water") highest = Math.max(highest, blockY);
    }
    return highest < 0 ? null : highest + 1;
  }

  function canStandAt(x, z, currentY) {
    const y = surfaceAt(x, z);
    return y !== null && Math.abs(y - currentY) <= 1 ? y : null;
  }

  function reset() {
    mobs.length = 0;
    const candidates = [[3, 4], [7, 8], [12, 5], [15, 12], [5, 14], [13, 15]];
    candidates.forEach(([x, z], index) => {
      const y = surfaceAt(x, z);
      if (y !== null && mobs.length < 4) mobs.push({ type: MOB_TYPES[index % MOB_TYPES.length], x: x + .5, y, z: z + .5, angle: index * 1.7, speed: .45 + (index % 3) * .1, turnTimer: 1 + index * .7, bob: index * 2.1 });
    });
  }

  function refresh() {
    mobs.forEach((mob) => {
      const y = surfaceAt(mob.x, mob.z);
      if (y === null) {
        const fallback = surfaceAt(config.WORLD_X / 2, config.WORLD_Z / 2);
        if (fallback !== null) { mob.x = config.WORLD_X / 2 + .5; mob.z = config.WORLD_Z / 2 + .5; mob.y = fallback; }
      } else mob.y = y;
    });
    if (!mobs.length) reset();
  }

  function update(delta, playerPosition) {
    mobs.forEach((mob) => {
      mob.turnTimer -= delta;
      if (mob.turnTimer <= 0) {
        mob.angle += (Math.random() - .5) * 1.5;
        mob.turnTimer = 1.5 + Math.random() * 2.5;
      }
      const nextX = mob.x + Math.sin(mob.angle) * mob.speed * delta;
      const nextZ = mob.z + Math.cos(mob.angle) * mob.speed * delta;
      const nextY = canStandAt(nextX, nextZ, mob.y);
      const nearPlayer = playerPosition && Math.hypot(nextX - playerPosition.x, nextZ - playerPosition.z) < 1.5;
      if (nextX < 1 || nextX > config.WORLD_X - 1 || nextZ < 1 || nextZ > config.WORLD_Z - 1 || nextY === null || nearPlayer) {
        mob.angle += Math.PI * (.7 + Math.random() * .6);
      } else {
        mob.x = nextX;
        mob.z = nextZ;
        mob.y = nextY;
      }
      mob.bob += delta * 5;
    });
  }

  reset();
  return { mobs, reset, refresh, update };
}
