import * as THREE from "three";

const MATERIALS = {
  mossling: { body: "#5dba68", belly: "#b9e58e", eye: "#183526" },
  emberbug: { body: "#e46b45", belly: "#ffd071", eye: "#331b2c" },
  crystalpup: { body: "#8a77d5", belly: "#c9c1ff", eye: "#171333" },
};

function material(color) { return new THREE.MeshLambertMaterial({ color }); }

function createMobMesh(type) {
  const colors = MATERIALS[type];
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(.42, 10, 8), material(colors.body));
  body.scale.set(1.2, .85, 1);
  body.position.y = .48;
  group.add(body);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(.27, 8, 6), material(colors.belly));
  belly.scale.set(.8, .7, .25);
  belly.position.set(0, .43, .35);
  group.add(belly);
  [-.14, .14].forEach((x) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.055, 6, 5), material(colors.eye));
    eye.position.set(x, .63, .37);
    group.add(eye);
  });
  if (type === "mossling") {
    [-.2, 0, .2].forEach((x, index) => {
      const sprout = new THREE.Mesh(new THREE.ConeGeometry(.08, .3 + index * .04, 5), material("#347f4a"));
      sprout.position.set(x, .95, 0);
      sprout.rotation.z = (index - 1) * .35;
      group.add(sprout);
    });
  } else if (type === "emberbug") {
    [-.28, .28].forEach((x) => {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), material("#ffb3a0"));
      wing.scale.set(.8, .35, .2);
      wing.position.set(x, .6, 0);
      group.add(wing);
    });
  } else {
    [-.2, .2].forEach((x) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(.1, .28, 4), material(colors.body));
      ear.position.set(x, .93, .02);
      group.add(ear);
    });
  }
  return group;
}

export function createMobRenderer({ mobWorld }) {
  const group = new THREE.Group();
  const meshes = [];

  function attach(scene) {
    while (group.children.length) group.remove(group.children[0]);
    meshes.length = 0;
    mobWorld.mobs.forEach((mob) => {
      const mesh = createMobMesh(mob.type);
      mesh.position.set(mob.x, mob.y, mob.z);
      group.add(mesh);
      meshes.push(mesh);
    });
    scene.add(group);
  }

  function update(time) {
    mobWorld.mobs.forEach((mob, index) => {
      const mesh = meshes[index];
      if (!mesh) return;
      mesh.position.set(mob.x, mob.y + Math.sin(mob.bob) * .035, mob.z);
      mesh.rotation.y = mob.angle;
    });
    group.visible = true;
    return time;
  }

  return { attach, update };
}
