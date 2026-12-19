import * as THREE from "three";

function material(color, texture) {
  return new THREE.MeshLambertMaterial({ color, map: texture || null });
}

function createTexture(textureData) {
  if (!textureData) return null;
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const context = canvas.getContext("2d");
  textureData.map.forEach((row, y) => [...row].forEach((paletteIndex, x) => {
    context.fillStyle = textureData.palette[parseInt(paletteIndex, 16)];
    context.fillRect(x, y, 1, 1);
  }));
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

function createMobMesh(spec) {
  const { body, head, leg, tail, colors } = spec;
  const group = new THREE.Group();
  const bodyTexture = createTexture(spec.texture);
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(body.width, body.height, body.length), material(colors.body, bodyTexture));
  bodyMesh.position.y = leg.length + body.height / 2;
  group.add(bodyMesh);

  const belly = new THREE.Mesh(new THREE.BoxGeometry(body.width * .72, body.height * .6, .08), material(colors.belly));
  belly.position.set(0, leg.length + body.height * .48, body.length / 2 + .04);
  group.add(belly);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(head.width, head.height, head.length), material(colors.body, bodyTexture));
  headMesh.position.set(0, leg.length + body.height * .72, body.length / 2 + head.length / 2);
  group.add(headMesh);

  [-head.width * .25, head.width * .25].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(Math.min(.07, head.height * .16), 6, 5), material(colors.eye));
    eye.position.set(x, headMesh.position.y + head.height * .12, headMesh.position.z + head.length / 2 + .02);
    group.add(eye);
  });

  [-1, 1].forEach((xSide) => [-1, 1].forEach((zSide) => {
    const legMesh = new THREE.Mesh(new THREE.BoxGeometry(leg.width, leg.length, leg.width), material(colors.accent || colors.body));
    legMesh.position.set(xSide * body.width * .32, leg.length / 2, zSide * body.length * .3);
    group.add(legMesh);
  }));

  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(tail.width, tail.length, 6), material(colors.accent || colors.body));
  tailMesh.rotation.x = -Math.PI / 2;
  tailMesh.position.set(0, leg.length + body.height * .72, -(body.length / 2 + tail.length / 2));
  group.add(tailMesh);
  return group;
}

export function createMobRenderer({ mobWorld, getCampfires = () => [] }) {
  const group = new THREE.Group();
  const foodGroup = new THREE.Group();
  const campfireGroup = new THREE.Group();
  const weaponGroup = new THREE.Group();
  const meshes = [];
  const foodMeshes = [];
  const weaponMeshes = [];

  function attach(scene) {
    while (group.children.length) group.remove(group.children[0]);
    while (foodGroup.children.length) foodGroup.remove(foodGroup.children[0]);
    while (campfireGroup.children.length) campfireGroup.remove(campfireGroup.children[0]);
    while (weaponGroup.children.length) weaponGroup.remove(weaponGroup.children[0]);
    meshes.length = 0;
    foodMeshes.length = 0;
    weaponMeshes.length = 0;
    mobWorld.mobs.forEach((mob, index) => {
      const mesh = createMobMesh(mob.spec);
      mesh.userData.mobIndex = index;
      mesh.traverse((part) => { part.userData.mobIndex = index; });
      mesh.position.set(mob.x, mob.y, mob.z);
      group.add(mesh);
      meshes.push(mesh);
    });
    mobWorld.foodDrops.forEach((food, index) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(.34, .18, .28), material(food.cooked ? "#8b4b2d" : "#d66b43"));
      mesh.userData.foodIndex = index;
      mesh.position.set(food.x, food.y, food.z);
      foodGroup.add(mesh);
      foodMeshes.push(mesh);
    });
    mobWorld.weaponDrops.forEach((weapon, index) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(.12, .72, .12), material(weapon.color));
      mesh.userData.weaponIndex = index;
      mesh.position.set(weapon.x, weapon.y, weapon.z);
      weaponGroup.add(mesh);
      weaponMeshes.push(mesh);
    });
    getCampfires().forEach((campfire, index) => {
      [-1, 1].forEach((x) => {
        const log = new THREE.Mesh(new THREE.BoxGeometry(.85, .12, .12), material("#6f4228"));
        log.userData.campfireIndex = index;
        log.position.set(campfire.x + x * .18, campfire.y + .08, campfire.z);
        log.rotation.y = x * .55;
        campfireGroup.add(log);
      });
      const flame = new THREE.Mesh(new THREE.ConeGeometry(.18, .5, 6), material("#f5a623"));
      flame.position.set(campfire.x, campfire.y + .38, campfire.z);
      flame.userData.campfire = true;
      flame.userData.campfireIndex = index;
      campfireGroup.add(flame);
    });
    scene.add(group);
    scene.add(foodGroup);
    scene.add(campfireGroup);
    scene.add(weaponGroup);
  }

  function update(time) {
    mobWorld.mobs.forEach((mob, index) => {
      const mesh = meshes[index];
      if (!mesh) return;
      mesh.position.set(mob.x, mob.y + Math.sin(mob.bob) * .035, mob.z);
      mesh.rotation.y = mob.angle;
      mesh.scale.setScalar(mob.attackPulse > 0 ? 1.08 : mob.hitPulse > 0 ? .92 : 1);
    });
    mobWorld.foodDrops.forEach((food, index) => {
      const mesh = foodMeshes[index];
      if (!mesh) return;
      mesh.position.set(food.x, food.y + Math.sin(food.bob) * .06, food.z);
      mesh.rotation.y += .02;
    });
    mobWorld.weaponDrops.forEach((weapon, index) => {
      const mesh = weaponMeshes[index];
      if (!mesh) return;
      mesh.position.set(weapon.x, weapon.y + Math.sin(weapon.bob) * .06, weapon.z);
      mesh.rotation.y += .025;
    });
    group.visible = true;
    return time;
  }

  return { attach, update };
}
