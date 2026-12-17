import * as THREE from "three";

import {
  CONFIG,
  ITEMS,
  roadCenter,
  terrainHeight
} from "../../shared/game.js";

const boxGeometry = new THREE.BoxGeometry(1, 1, 1);

const materials = new Map();

function material(color) {
  if (!materials.has(color)) {
    materials.set(
      color,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.85,
        flatShading: true
      })
    );
  }

  return materials.get(color);
}

function box(parent, w, h, d, color, x, y, z) {
  const mesh = new THREE.Mesh(
    boxGeometry,
    material(color)
  );

  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);

  mesh.castShadow = true;
  mesh.receiveShadow = true;

  parent.add(mesh);

  return mesh;
}

function cylinder(parent, radius, height, color, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(
      radius,
      radius,
      height,
      12
    ),
    material(color)
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;

  parent.add(mesh);

  return mesh;
}

// Repeatable scenery on every client.
function random(seed) {
  const x = Math.sin(seed * 91.765) * 43758.5453;

  return x - Math.floor(x);
}

function createRV() {
  const group = new THREE.Group();

  const cream = 0xffe7b4;
  const orange = 0xe86b38;
  const dark = 0x303443;
  const glass = 0x69c6cd;

  // Lower shell and interior deck.
  box(group, 2.85, 0.7, 6, cream, 0, 0.1, 0);
  box(group, 2.6, 0.12, 5.7, 0xab794c, 0, 0.5, 0);

  // Side panels with open upper body for visibility.
  for (const side of [-1, 1]) {
    box(group, 0.12, 0.65, 5.9,
      cream, side * 1.38, 0.75, 0);

    box(group, 0.14, 0.2, 5.95,
      orange, side * 1.4, 0.4, 0);

    for (const z of [-2.8, -1, 1, 2.8]) {
      box(group, 0.12, 1.45, 0.12,
        cream, side * 1.38, 1.5, z);
    }

    box(group, 0.14, 0.15, 5.95,
      cream, side * 1.38, 2.25, 0);
  }

  // Windscreen.
  box(group, 2.7, 1.05, 0.12, glass, 0, 1.55, -2.93);

  box(group, 2.9, 0.18, 1.15,
    cream, 0, 2.3, -2.45);

  // Rear panel kept low so players can see cargo.
  box(group, 2.8, 0.42, 0.14,
    cream, 0, 0.68, 2.93);

  // Front bumper.
  box(group, 3, 0.22, 0.3,
    dark, 0, -0.15, -3.1);

  // Rear bumper.
  box(group, 3, 0.22, 0.3,
    dark, 0, -0.15, 3.1);

  for (const x of [-1.05, 1.05]) {
    box(group, 0.4, 0.22, 0.1,
      0xffed8b, x, 0.25, -3.05);

    box(group, 0.28, 0.25, 0.1,
      0xed3939, x, 0.25, 3.05);
  }

  const wheels = [];

  for (const x of [-1.36, 1.36]) {
    for (const z of [-1.9, 1.95]) {
      const wheel = cylinder(
        group,
        0.56,
        0.42,
        0x24242d,
        x,
        -0.3,
        z
      );

      wheel.rotation.z = Math.PI / 2;

      cylinder(
        wheel,
        0.28,
        0.45,
        0xb9c3c9,
        0,
        0,
        0
      );

      box(wheel, 0.42, 0.47, 0.07,
        0x777b80, 0, 0, 0);

      wheels.push(wheel);
    }
  }

  // Driver seat.
  box(group, 0.65, 0.35, 0.65,
    0x624d42, -0.7, 0.72, -2);

  box(group, 0.65, 0.75, 0.15,
    0x624d42, -0.7, 1, -1.7);

  // Dashboard.
  box(group, 2.5, 0.4, 0.4,
    dark, 0, 0.87, -2.62);

  group.userData.wheels = wheels;

  return group;
}

function createCharacter(color) {
  const group = new THREE.Group();

  const skin = 0xffbc87;
  const shoes = 0x343445;

  const body = box(
    group, 0.53, 0.59, 0.34,
    color, 0, 0.73, 0
  );

  box(group, 0.53, 0.51, 0.5,
    skin, 0, 1.28, 0);

  // Oversized cartoon cap.
  box(group, 0.62, 0.18, 0.59,
    color, 0, 1.58, 0);

  box(group, 0.58, 0.07, 0.24,
    color, 0, 1.52, -0.34);

  for (const side of [-1, 1]) {
    box(group, 0.07, 0.09, 0.04,
      0x20212b, side * 0.13, 1.31, -0.26);
  }

  const legs = [];
  const arms = [];

  for (const side of [-1, 1]) {
    legs.push(
      box(group, 0.2, 0.42, 0.23,
        shoes, side * 0.15, 0.23, 0)
    );

    arms.push(
      box(group, 0.16, 0.52, 0.18,
        skin, side * 0.36, 0.78, 0)
    );
  }

  group.userData = { body, legs, arms };

  return group;
}

function createItem(type) {
  const group = new THREE.Group();

  const color = ITEMS[type].color;

  switch (type) {
    case "tyre": {
      const tyre = new THREE.Mesh(
        new THREE.TorusGeometry(0.27, 0.11, 8, 16),
        material(color)
      );

      tyre.rotation.x = Math.PI / 2;
      tyre.castShadow = true;

      group.add(tyre);
      break;
    }

    case "fuel":
      box(group, 0.35, 0.52, 0.25,
        color, 0, 0, 0);

      box(group, 0.22, 0.1, 0.12,
        0x36383e, 0, 0.29, 0);
      break;

    case "extinguisher":
      cylinder(group, 0.14, 0.5,
        color, 0, 0, 0);

      box(group, 0.24, 0.1, 0.12,
        0x30323b, 0, 0.29, 0);
      break;

    default:
      box(group, 0.55, 0.3, 0.32,
        color, 0, 0, 0);

      box(group, 0.22, 0.13, 0.1,
        0x34353d, 0, 0.2, 0);
  }

  return group;
}

function createTrack(scene) {
  const roadVertices = [];
  const groundVertices = [];

  const segments = Math.ceil(
    (CONFIG.finishDistance + 300) / 4
  );

  const dummy = new THREE.Object3D();

  const markings = new THREE.InstancedMesh(
    boxGeometry,
    material(0xffeab2),
    segments
  );

  let markingCount = 0;

  for (let i = -15; i < segments; i++) {
    const a = i * 4;
    const b = a + 4;

    const ax = roadCenter(a);
    const bx = roadCenter(b);

    const ay = terrainHeight(a);
    const by = terrainHeight(b);

    function strip(vertices, width, offset) {
      vertices.push(
        ax - width, ay + offset, -a,
        ax + width, ay + offset, -a,
        bx - width, by + offset, -b,

        bx - width, by + offset, -b,
        ax + width, ay + offset, -a,
        bx + width, by + offset, -b
      );
    }

    strip(roadVertices, CONFIG.roadWidth / 2, 0.025);
    strip(groundVertices, 100, -0.04);

    if (i % 2 === 0) {
      dummy.position.set(
        roadCenter(a + 2),
        terrainHeight(a + 2) + 0.08,
        -(a + 2)
      );

      dummy.scale.set(0.18, 0.035, 2.6);

      dummy.rotation.set(
        Math.atan((by - ay) / 4),
        -Math.atan((bx - ax) / 4),
        0
      );

      dummy.updateMatrix();

      markings.setMatrixAt(markingCount++, dummy.matrix);
    }
  }

  markings.count = markingCount;
  scene.add(markings);

  function geometry(vertices, color) {
    const geo = new THREE.BufferGeometry();

    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertices, 3)
    );

    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, material(color));

    mesh.receiveShadow = true;

    scene.add(mesh);
  }

  geometry(groundVertices, 0xe6b36c);
  geometry(roadVertices, 0x57515a);
}

function createScenery(scene) {
  const count = 440;

  const cacti = new THREE.InstancedMesh(
    boxGeometry,
    material(0x4d9864),
    count * 3
  );

  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    material(0xb66b4b),
    count
  );

  const mountains = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1, 1, 6),
    material(0xbd7352),
    110
  );

  const dummy = new THREE.Object3D();

  function place(mesh, index, x, y, z, sx, sy, sz) {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();

    mesh.setMatrixAt(index, dummy.matrix);
  }

  for (let i = 0; i < count; i++) {
    const d = random(i + 23) * 2050;

    const side = i % 2 === 0 ? 1 : -1;

    const x = roadCenter(d) +
      side * (10 + random(i + 80) * 27);

    const y = terrainHeight(d);

    const h = 1.2 + random(i + 71) * 2.4;

    place(cacti, i * 3,
      x, y + h / 2, -d,
      0.35, h, 0.35);

    place(cacti, i * 3 + 1,
      x + 0.34, y + h * 0.52, -d,
      0.75, 0.25, 0.28);

    place(cacti, i * 3 + 2,
      x + 0.67, y + h * 0.65, -d,
      0.26, 0.85, 0.28);

    const size = 0.35 + random(i + 11) * 1.8;

    place(rocks, i,
      x + side * 3,
      y,
      -d - 2,
      size,
      size * 0.7,
      size);
  }

  for (let i = 0; i < 110; i++) {
    const d = i * 19;

    const side = i % 2 === 0 ? 1 : -1;

    place(
      mountains,
      i,
      side * (40 + random(i + 77) * 35),
      5,
      -d,
      18 + random(i + 13) * 18,
      20 + random(i + 19) * 32,
      24
    );
  }

  scene.add(cacti, rocks, mountains);

  return { cacti, rocks, mountains };
}

function createFinish(scene) {
  const d = CONFIG.finishDistance;

  const x = roadCenter(d);
  const y = terrainHeight(d);

  for (const side of [-1, 1]) {
    box(scene, 0.4, 7, 0.4,
      0xf6e6bb, x + side * 7, y + 3.5, -d);
  }

  for (let i = 0; i < 14; i++) {
    for (let j = 0; j < 2; j++) {
      box(
        scene,
        1,
        0.8,
        0.2,
        (i + j) % 2 ? 0xffffff : 0x222531,
        x - 6.5 + i,
        y + 5.5 + j * 0.8,
        -d
      );
    }
  }
}

export class Graphics {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: "high-performance"
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();

    this.scene.background = new THREE.Color(0x91d7ed);

    this.scene.fog = new THREE.Fog(
      0xf1c994,
      45,
      175
    );

    this.camera = new THREE.PerspectiveCamera(
      65,
      innerWidth / innerHeight,
      0.1,
      240
    );

    this.sun = new THREE.DirectionalLight(
      0xffe6c2,
      2.4
    );

    this.sun.castShadow = true;

    Object.assign(this.sun.shadow.camera, {
      top: 25,
      bottom: -25,
      left: -25,
      right: 25,
      near: 0.5,
      far: 100
    });

    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0005;

    this.scene.add(this.sun, this.sun.target);

    this.scene.add(
      new THREE.HemisphereLight(
        0xfff5db,
        0xd28b60,
        1.8
      )
    );

    createTrack(this.scene);

    this.scenery = createScenery(this.scene);

    createFinish(this.scene);

    this.rv = createRV();

    this.scene.add(this.rv);

    this.characters = new Map();
    this.items = new Map();

    this.cameraAngle = 0;
    this.cameraHeight = 6.8;

    this.target = new THREE.Vector3();

    this.lowQuality = matchMedia("(pointer: coarse)").matches;

    this.setQuality(this.lowQuality);

    window.addEventListener("resize", () => this.resize());
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(innerWidth, innerHeight);
  }

  setQuality(low) {
    this.lowQuality = low;

    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, low ? 1 : 1.7)
    );

    this.renderer.shadowMap.enabled = !low;

    this.renderer.shadowMap.type =
      THREE.PCFSoftShadowMap;

    this.scenery.rocks.visible = !low;

    this.scene.fog.far = low ? 110 : 175;

    this.resize();
  }

  update(state, localId, predicted, dt, time) {
    const alpha = 1 - Math.exp(-16 * dt);

    if (!state) {
      this.rv.position.set(0, 0.86, 0);

      this.camera.position.set(
        Math.sin(time * 0.18) * 8,
        4.5,
        Math.cos(time * 0.18) * 8
      );

      this.camera.lookAt(0, 1.5, 0);

      this.sun.position.set(12, 22, 9);

      this.renderer.render(this.scene, this.camera);

      return;
    }

    const r = state.rv;

    const target = this.target.set(r.x, r.y, r.z);

    if (this.rv.position.distanceTo(target) > 15) {
      this.rv.position.copy(target);
    } else {
      this.rv.position.lerp(target, alpha);
    }

    const wobble = Math.sin(time * 17) *
      Math.min(r.speed / 30, 1) *
      (r.flat ? 0.065 : 0.012);

    this.rv.rotation.x = r.pitch;

    this.rv.rotation.z = r.roll + wobble;

    for (const wheel of this.rv.userData.wheels) {
      wheel.rotateY(-r.speed * dt / 0.56);
    }

    this.rv.userData.wheels[0].scale.x =
      r.flat ? 0.65 : 1;

    const active = new Set();

    for (const p of state.players) {
      if (!p.connected) continue;

      active.add(p.id);

      let model = this.characters.get(p.id);

      if (!model) {
        model = createCharacter(p.color);

        this.characters.set(p.id, model);
        this.rv.add(model);
      }

      const pos = p.id === localId &&
        predicted &&
        p.role !== "Driver"
        ? predicted
        : p;

      const walking = Math.hypot(
        model.position.x - pos.x,
        model.position.z - pos.z
      ) > 0.035;

      model.position.x +=
        (pos.x - model.position.x) * alpha;

      model.position.z +=
        (pos.z - model.position.z) * alpha;

      model.position.y = 0.57 + p.y;

      const swing = walking
        ? Math.sin(time * 14) * 0.55
        : 0;

      model.userData.legs[0].rotation.x = swing;
      model.userData.legs[1].rotation.x = -swing;

      model.userData.arms[0].rotation.x =
        p.held !== null ? 1.1 : -swing;

      model.userData.arms[1].rotation.x =
        p.held !== null ? 1.1 : swing;

      model.rotation.z =
        -r.roll * 1.4 +
        Math.sin(time * 5 + p.z) * 0.035;
    }

    for (const [id, model] of this.characters) {
      if (!active.has(id)) {
        this.rv.remove(model);
        this.characters.delete(id);
      }
    }

    for (const item of state.items) {
      let model = this.items.get(item.id);

      if (!model) {
        model = createItem(item.type);

        this.items.set(item.id, model);
        this.rv.add(model);
      }

      model.position.lerp(
        this.target.set(
          item.x,
          item.y + 0.57,
          item.z
        ),
        alpha
      );

      if (item.y > 0.3 && item.owner === null) {
        model.rotation.x += dt * 7;
      } else {
        model.rotation.x = 0;
      }
    }

    const position = this.rv.position;

    const angle = this.cameraAngle;

    this.camera.position.set(
      position.x + Math.sin(angle) * 8.5,
      position.y + this.cameraHeight,
      position.z + Math.cos(angle) * 8.5
    );

    this.camera.lookAt(
      position.x,
      position.y + 0.7,
      position.z - 2
    );

    this.sun.position.set(
      position.x + 15,
      position.y + 25,
      position.z + 10
    );

    this.sun.target.position.copy(position);

    this.renderer.render(this.scene, this.camera);
  }
}
