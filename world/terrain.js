export const BLOCK_COLORS = {
  grass: "#72c45a", dirt: "#b8784a", stone: "#aebcc0", water: "#55bdd7", wood: "#d08a4b",
  leaf: "#3a9d55", apple: "#e84f5a", coral: "#f28c79", crystal: "#9c8cff", cactus: "#5cae6b", gold: "#ffd84d",
};

export const WORLD_THEMES = {
  meadow: { sky: "#7bcbe0", fog: "#bce6d9", blocks: { grass: "#72c45a", dirt: "#b8784a", stone: "#aebcc0", water: "#55bdd7", wood: "#d08a4b" } },
  ocean: { sky: "#55b8d2", fog: "#a7e3e5", blocks: { grass: "#69d4a0", dirt: "#a98264", stone: "#8daab2", water: "#208fc5", wood: "#bd8a56" } },
  space: { sky: "#172047", fog: "#303d70", blocks: { grass: "#8adfba", dirt: "#9c78b8", stone: "#9ba9d1", water: "#4b9fe8", wood: "#d2a05c" } },
  desert: { sky: "#efb46f", fog: "#f5d19b", blocks: { grass: "#d9c16f", dirt: "#bd824c", stone: "#b9a28a", water: "#63c6d0", wood: "#a66f43" } },
  forest: { sky: "#72b9a1", fog: "#b7d5a8", blocks: { grass: "#4fa65e", dirt: "#815e43", stone: "#83978d", water: "#4baab5", wood: "#69452f" } },
};

function seededNoise(seed, x, z) {
  const value = Math.sin((x + seed) * 12.9898 + (z - seed) * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function terrainHeight(config, x, z) {
  const waves = Math.sin((x + config.SEED * .001) * .62) + Math.cos((z - config.SEED * .001) * .57);
  return Math.max(1, Math.min(config.MAX_HEIGHT - 1, 2 + Math.round(waves * .48 + (seededNoise(config.SEED, x, z) - .5) * .8)));
}

export function generateTerrain({ voxels, config, mod }) {
  voxels.clear();
  const setVoxel = (x, y, z, type) => voxels.set(`${x},${y},${z}`, type);
  for (let x = 0; x < config.WORLD_X; x += 1) {
    for (let z = 0; z < config.WORLD_Z; z += 1) {
      const height = terrainHeight(config, x, z);
      const basin = height === 1 && Math.sin(x * .8) + Math.cos(z * .7) < -.35;
      if (basin) {
        setVoxel(x, 0, z, "dirt");
        setVoxel(x, 1, z, "water");
        continue;
      }
      for (let y = 0; y < height; y += 1) setVoxel(x, y, z, y === height - 1 ? "grass" : y === height - 2 ? "dirt" : "stone");
      const structure = mod?.generationRules?.structure || "classic";
      const density = mod?.generationRules?.density || "low";
      const treeChance = density === "high" ? .72 : density === "medium" ? .8 : .86;
      const tree = height >= 2 && seededNoise(config.SEED, x + 17, z - 11) > treeChance && x > 1 && z > 1 && x < config.WORLD_X - 2 && z < config.WORLD_Z - 2;
      if (tree) {
        setVoxel(x, height, z, "wood");
        setVoxel(x, height + 1, z, "wood");
        const leafType = structure === "apple-grove" ? "leaf" : "grass";
        setVoxel(x, height + 1, z + 1, leafType);
        setVoxel(x + 1, height + 1, z, leafType);
        if (structure === "apple-grove") setVoxel(x + 1, height + 1, z + 1, "apple");
      }
      if (structure === "coral-reef" && height === 1 && seededNoise(config.SEED, x - 4, z + 9) > .65) setVoxel(x, height + 1, z, "coral");
      if (structure === "crystal-field" && seededNoise(config.SEED, x + 31, z - 7) > .88) setVoxel(x, height, z, "crystal");
      if (structure === "cactus-garden" && seededNoise(config.SEED, x - 13, z + 5) > .9) setVoxel(x, height, z, "cactus");
    }
  }
}
