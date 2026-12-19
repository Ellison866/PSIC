export const DEFAULT_MOBS = [
  { id: "mossling", name: "Mossling", body: { length: .95, width: .62, height: .55 }, head: { length: .42, width: .48, height: .42 }, leg: { length: .42, width: .14 }, tail: { length: .3, width: .1 }, speed: .45, colors: { body: "#5dba68", belly: "#b9e58e", eye: "#183526", accent: "#347f4a" } },
  { id: "emberbug", name: "Emberbug", body: { length: .8, width: .58, height: .48 }, head: { length: .38, width: .42, height: .38 }, leg: { length: .34, width: .12 }, tail: { length: .38, width: .09 }, speed: .55, colors: { body: "#e46b45", belly: "#ffd071", eye: "#331b2c", accent: "#ffb3a0" } },
  { id: "crystalpup", name: "Crystalpup", body: { length: 1.05, width: .66, height: .62 }, head: { length: .48, width: .5, height: .48 }, leg: { length: .5, width: .15 }, tail: { length: .42, width: .11 }, speed: .4, colors: { body: "#8a77d5", belly: "#c9c1ff", eye: "#171333", accent: "#b8adff" } },
];

export const DEFAULT_WEAPONS = [
  { id: "stone-sword", name: "Stone Sword", damage: 2, color: "#89939a" },
  { id: "wooden-spear", name: "Wooden Spear", damage: 1, color: "#a86f3e" },
  { id: "crystal-staff", name: "Crystal Staff", damage: 3, color: "#9c8cff" },
];

export function createMobWorld({ voxels, config, getSpecs = () => [] }) {
  const mobs = [];
  const foodDrops = [];
  const weaponDrops = [];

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
    foodDrops.length = 0;
    weaponDrops.length = 0;
    const specs = getSpecs();
    if (!specs.length) return;
    const candidates = [[3, 4], [7, 8], [12, 5], [15, 12], [5, 14], [13, 15]];
    candidates.forEach(([x, z], index) => {
      const y = surfaceAt(x, z);
      if (y !== null && mobs.length < 4) {
        const spec = specs[index % specs.length];
        mobs.push({ spec, x: x + .5, y, z: z + .5, angle: index * 1.7, speed: spec.speed, turnTimer: 1 + index * .7, bob: index * 2.1, health: 2, attackCooldown: 0 });
      }
    });
    [[4, 7], [10, 10], [14, 6]].forEach(([x, z], index) => {
      const y = surfaceAt(x, z);
      if (y !== null) weaponDrops.push({ ...DEFAULT_WEAPONS[index], x: x + .5, y: y + .35, z: z + .5, bob: index });
    });
  }

  function setSpecs() { reset(); }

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

  function update(delta, playerPosition, onPlayerHit) {
    mobs.forEach((mob) => {
      mob.attackCooldown = Math.max(0, mob.attackCooldown - delta);
      mob.turnTimer -= delta;
      const distanceToPlayer = playerPosition ? Math.hypot(playerPosition.x - mob.x, playerPosition.z - mob.z) : Infinity;
      const hunting = distanceToPlayer < 6;
      if (hunting) {
        mob.angle = Math.atan2(playerPosition.x - mob.x, playerPosition.z - mob.z);
      } else if (mob.turnTimer <= 0) {
        mob.angle += (Math.random() - .5) * 1.5;
        mob.turnTimer = 1.5 + Math.random() * 2.5;
      }
      const nextX = mob.x + Math.sin(mob.angle) * mob.speed * delta;
      const nextZ = mob.z + Math.cos(mob.angle) * mob.speed * delta;
      const nextY = canStandAt(nextX, nextZ, mob.y);
      const nearPlayer = playerPosition && Math.hypot(nextX - playerPosition.x, nextZ - playerPosition.z) < 1.25;
      if (nearPlayer && mob.attackCooldown <= 0) {
        mob.attackCooldown = 1.2;
        mob.attackPulse = .22;
        if (onPlayerHit) onPlayerHit(mob.spec);
      }
      if (nextX < 1 || nextX > config.WORLD_X - 1 || nextZ < 1 || nextZ > config.WORLD_Z - 1 || nextY === null || nearPlayer) {
        mob.angle += Math.PI * (.7 + Math.random() * .6);
      } else {
        mob.x = nextX;
        mob.z = nextZ;
        mob.y = nextY;
      }
      mob.bob += delta * 5;
      mob.attackPulse = Math.max(0, (mob.attackPulse || 0) - delta);
      mob.hitPulse = Math.max(0, (mob.hitPulse || 0) - delta);
    });
    foodDrops.forEach((food) => { food.bob += delta * 3; });
  }

  function damage(index, amount = 1) {
    const mob = mobs[index];
    if (!mob) return false;
    mob.health -= amount;
    mob.hitPulse = .2;
    if (mob.health > 0) return false;
    mobs.splice(index, 1);
    const food = { x: mob.x, y: mob.y + .35, z: mob.z, bob: 0, cooked: false };
    foodDrops.push(food);
    return food;
  }

  function cookFood(index) {
    const food = foodDrops[index];
    if (!food || food.cooked) return false;
    food.cooked = true;
    return true;
  }

  function pickupFood(index) {
    if (index < 0 || index >= foodDrops.length || !foodDrops[index].cooked) return false;
    foodDrops.splice(index, 1);
    return true;
  }

  function dropFood(food) {
    foodDrops.push({ x: food.x, y: food.y, z: food.z, bob: 0, cooked: true });
  }

  function pickupWeapon(index) {
    if (index < 0 || index >= weaponDrops.length) return null;
    return weaponDrops.splice(index, 1)[0];
  }

  function eatFood(index) {
    if (index < 0 || index >= foodDrops.length || !foodDrops[index].cooked) return false;
    foodDrops.splice(index, 1);
    return true;
  }

  reset();
  return { mobs, foodDrops, weaponDrops, reset, setSpecs, refresh, update, damage, cookFood, pickupFood, dropFood, pickupWeapon, eatFood };
}
