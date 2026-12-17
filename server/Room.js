import RAPIER from "@dimforge/rapier3d-compat";

import {
  CONFIG,
  EVENTS,
  ITEMS,
  ROLES,
  clamp,
  terrainHeight,
  roadCenter,
  movePassenger
} from "../shared/game.js";

const DT = 1 / CONFIG.tickRate;

export class Room {
  constructor(code) {
    this.code = code;

    this.players = new Map();

    this.world = new RAPIER.World({
      x: 0,
      y: CONFIG.gravity,
      z: 0
    });

    this.world.timestep = DT;

    const chassis = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(0, 1, 0)
      .lockRotations();

    this.body = this.world.createRigidBody(chassis);

    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(1.4, 0.55, 3)
        .setMass(1800),
      this.body
    );

    this.rv = {
      speed: 0,
      health: 100,
      fuel: 100,
      temperature: 40,
      distance: 0,

      flat: false,
      overheating: false,

      roll: 0,
      pitch: 0
    };

    this.items = [];

    this.checkpoint = 0;
    this.completedEvents = new Set();

    this.status = "waiting";
    this.message = "Waiting for another player...";

    this.messageTime = 0;
    this.restartTimer = 0;
    this.elapsed = 0;

    this.emptySince = Date.now();

    this.spawnItems();
  }

  spawnItems() {
    this.items = Object.keys(ITEMS).map((type, index) => ({
      id: index,
      type,

      x: index % 2 === 0 ? -0.78 : 0.78,
      y: 0.24,
      z: index < 2 ? 0.2 : 1.65,

      vx: 0,
      vy: 0,
      vz: 0,

      owner: null,
      cooldown: 0
    }));
  }

  addPlayer(id, name, color, token) {
    if (this.players.size >= CONFIG.maxPlayers) {
      return null;
    }

    const role = ROLES.find(role =>
      ![...this.players.values()].some(p => p.role === role)
    );

    const p = {
      id,
      name,
      color,
      token,

      role,
      connected: true,
      disconnectedAt: 0,

      x: role === "Driver" ? -0.7 : 0,
      y: 0,
      z: role === "Driver" ? -2 : 0.8,

      vy: 0,

      held: null,

      input: {
        x: 0,
        z: 0
      },

      lastInput: Date.now(),
      lastAction: 0
    };

    this.players.set(id, p);

    this.emptySince = null;

    if (this.connectedCount() >= 2 &&
        this.status === "waiting") {
      this.status = "playing";
      this.notify("Next stop: Sunburst Festival!", 5);
    }

    return p;
  }

  connectedCount() {
    return [...this.players.values()]
      .filter(p => p.connected).length;
  }

  reconnect(token) {
    const player = [...this.players.values()]
      .find(p => p.token === token && !p.connected);

    if (!player) return null;

    if (Date.now() - player.disconnectedAt > 30000) {
      return null;
    }

    player.connected = true;
    player.lastInput = Date.now();
    player.input = { x: 0, z: 0 };

    this.emptySince = null;

    return player;
  }

  disconnect(id) {
    const p = this.players.get(id);

    if (!p) return;

    p.connected = false;
    p.disconnectedAt = Date.now();
    p.input = { x: 0, z: 0 };

    this.dropItem(p, false);

    if (!this.connectedCount()) {
      this.emptySince = Date.now();
    }
  }

  cleanupPlayers() {
    for (const [id, p] of this.players) {
      if (
        !p.connected &&
        Date.now() - p.disconnectedAt > 30000
      ) {
        this.players.delete(id);
      }
    }

    const driver = this.driver();

    if (!driver) {
      const next = [...this.players.values()]
        .find(p => p.connected);

      if (next) {
        const previous = [...this.players.values()]
          .find(p => p.role === "Driver");

        if (previous) previous.role = next.role;

        next.role = "Driver";
      }
    }
  }

  driver() {
    return [...this.players.values()]
      .find(p => p.role === "Driver" && p.connected);
  }

  setInput(id, input) {
    const p = this.players.get(id);

    if (!p || !p.connected || !input) return;

    p.input = {
      x: Number.isFinite(input.x)
        ? clamp(input.x, -1, 1) : 0,

      z: Number.isFinite(input.z)
        ? clamp(input.z, -1, 1) : 0
    };

    p.lastInput = Date.now();
  }

  notify(message, seconds = 3) {
    this.message = message;
    this.messageTime = seconds;
  }

  action(id, action) {
    const p = this.players.get(id);

    if (!p || !p.connected) return;

    if (Date.now() - p.lastAction < 120) return;

    p.lastAction = Date.now();

    if (action === "restart" && this.status === "won") {
      this.checkpoint = 0;
      this.restart();
      return;
    }

    if (this.status !== "playing") return;

    switch (action) {
      case "grab":
        if (p.held !== null) {
          this.dropItem(p, false);
        } else {
          this.grabItem(p);
        }
        break;

      case "throw":
        this.dropItem(p, true);
        break;

      case "use":
        this.useItem(p);
        break;

      case "jump":
        if (p.y <= 0.01 && p.role !== "Driver") {
          p.vy = 5;
        }
        break;

      case "swap":
        this.swapDriver(p);
        break;
    }
  }

  swapDriver(p) {
    if (p.role === "Driver") return;

    const old = this.driver();

    if (old) {
      old.role = p.role;
      old.x = p.x;
      old.z = p.z;
      old.input = { x: 0, z: 0 };
    }

    p.role = "Driver";
    p.x = -0.7;
    p.z = -2;
    p.y = 0;
    p.vy = 0;
    p.input = { x: 0, z: 0 };

    this.notify(`${p.name} is driving!`);
  }

  grabItem(p) {
    let nearest = null;
    let best = 1.65;

    for (const item of this.items) {
      if (item.owner !== null) continue;

      const distance = Math.hypot(
        item.x - p.x,
        item.z - p.z,
        item.y - p.y
      );

      if (distance < best) {
        best = distance;
        nearest = item;
      }
    }

    if (!nearest) {
      this.notify("Move closer to an item.", 1.5);
      return;
    }

    p.held = nearest.id;
    nearest.owner = p.id;

    nearest.vx = 0;
    nearest.vy = 0;
    nearest.vz = 0;

    this.notify(
      `${p.name} grabbed the ${ITEMS[nearest.type].name}`
    );
  }

  dropItem(p, throwing) {
    if (p.held === null) return;

    const item = this.items.find(i => i.id === p.held);

    if (item) {
      item.owner = null;

      item.x = p.x;
      item.y = p.y + 0.8;
      item.z = p.z;

      item.vx = throwing ? p.input.x * 5 : 0;
      item.vy = throwing ? 4 : 0;
      item.vz = throwing
        ? (p.input.z || -1) * 6
        : 0;
    }

    p.held = null;
  }

  useItem(p) {
    const item = this.items.find(i => i.id === p.held);

    if (!item) {
      this.notify("Grab an item first.");
      return;
    }

    if (item.cooldown > 0) {
      this.notify("Item recharging...", 1);
      return;
    }

    switch (item.type) {
      case "tyre":
        if (!this.rv.flat) {
          this.notify("All tyres are fine.");
          return;
        }

        this.rv.flat = false;
        this.notify("Tyre replaced!");
        break;

      case "fuel":
        this.rv.fuel = Math.min(100, this.rv.fuel + 65);
        this.notify("Fuel tank refilled!");
        break;

      case "extinguisher":
        this.rv.temperature = 32;
        this.rv.overheating = false;
        this.notify("Engine cooled!");
        break;

      case "toolbox":
        this.rv.health = Math.min(100, this.rv.health + 35);
        this.notify("RV repaired!");
        break;
    }

    item.cooldown = 8;
  }

  updatePlayers(dt) {
    for (const p of this.players.values()) {
      if (!p.connected) continue;

      if (Date.now() - p.lastInput > 400) {
        p.input = { x: 0, z: 0 };
      }

      if (p.role === "Driver") {
        p.x = -0.7;
        p.z = -2;
        p.y = 0;
        p.vy = 0;
        continue;
      }

      movePassenger(
        p,
        p.input.x,
        p.input.z,
        dt
      );

      p.vy += CONFIG.gravity * dt;
      p.y += p.vy * dt;

      if (p.y < 0) {
        p.y = 0;
        p.vy = 0;
      }
    }
  }

  updateItems(dt) {
    for (const item of this.items) {
      item.cooldown = Math.max(0, item.cooldown - dt);

      if (item.owner !== null) {
        const p = this.players.get(item.owner);

        if (p) {
          item.x = p.x + 0.28;
          item.y = p.y + 0.95;
          item.z = p.z - 0.35;
          continue;
        }

        item.owner = null;
      }

      item.vy += CONFIG.gravity * dt;

      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.z += item.vz * dt;

      if (item.y < 0.24) {
        item.y = 0.24;
        item.vy = Math.abs(item.vy) * 0.28;

        item.vx *= 0.93;
        item.vz *= 0.93;
      }

      if (Math.abs(item.x) > 1.15) {
        item.x = clamp(item.x, -1.15, 1.15);
        item.vx *= -0.55;
      }

      if (Math.abs(item.z) > 2.5) {
        item.z = clamp(item.z, -2.5, 2.5);
        item.vz *= -0.55;
      }
    }
  }

  updateVehicle(dt) {
    const rv = this.rv;
    const driver = this.driver();

    const throttle = driver ? -driver.input.z : 0;
    const steering = driver ? driver.input.x : 0;

    const pos = this.body.translation();
    const velocity = this.body.linvel();

    const distance = Math.max(0, -pos.z);

    const center = roadCenter(distance);

    const offset = Math.abs(pos.x - center);

    const offRoad = offset > CONFIG.roadWidth / 2;

    let maxSpeed = CONFIG.vehicle.topSpeed;

    if (rv.flat) maxSpeed *= 0.35;
    if (rv.overheating) maxSpeed *= 0.3;
    if (offRoad) maxSpeed *= 0.55;

    if (throttle > 0) {
      rv.speed += throttle * CONFIG.vehicle.acceleration * dt;
    } else if (throttle < 0) {
      rv.speed += throttle * CONFIG.vehicle.brake * dt;
    } else {
      rv.speed *= Math.exp(-0.4 * dt);
    }

    const slope =
      terrainHeight(distance + 1) -
      terrainHeight(distance);

    rv.speed -= slope * 8 * dt;

    rv.speed = clamp(rv.speed, 0, maxSpeed);

    const desiredX =
      steering * CONFIG.vehicle.steering *
      Math.min(1, rv.speed / 7);

    let vx = velocity.x +
      (desiredX - velocity.x) *
      Math.min(1, dt * 5);

    // Keep the RV within the playable terrain.
    if (offset > 24) {
      vx += (center - pos.x) * dt * 3;
    }

    // Spring-damper suspension with gravity compensation.
    const ground = terrainHeight(distance);
    const targetY = ground + 0.86;

    const compression = targetY - pos.y;

    const springForce = Math.max(
      0,
      compression * 120 -
      velocity.y * 13 -
      CONFIG.gravity
    );

    const vy = velocity.y + springForce * dt;

    this.body.setLinvel({
      x: vx,
      y: vy,
      z: -rv.speed
    }, true);

    this.world.step();

    const next = this.body.translation();

    rv.distance = Math.max(0, -next.z);

    rv.roll += (
      -vx * 0.025 -
      rv.roll
    ) * dt * 6;

    rv.pitch += (
      Math.atan(slope) -
      rv.pitch
    ) * dt * 5;

    rv.fuel -= rv.speed *
      CONFIG.vehicle.fuelPerMeter * dt;

    if (offRoad && rv.speed > 4) {
      rv.health -= 1.8 * dt;
    }

    if (rv.overheating) {
      rv.health -= 2.2 * dt;
    }

    if (rv.flat && rv.speed > 5) {
      rv.health -= 0.6 * dt;
    }

    if (!rv.overheating) {
      rv.temperature += (
        42 + rv.speed * 0.8 - rv.temperature
      ) * dt * 0.4;
    }

    rv.fuel = clamp(rv.fuel, 0, 100);
    rv.health = clamp(rv.health, 0, 100);
  }

  updateEvents() {
    for (const event of EVENTS) {
      if (this.completedEvents.has(event.distance)) {
        continue;
      }

      if (this.rv.distance < event.distance) {
        continue;
      }

      this.completedEvents.add(event.distance);

      switch (event.type) {
        case "flat":
          this.rv.flat = true;
          break;

        case "heat":
          this.rv.overheating = true;
          this.rv.temperature = 115;
          break;

        case "fuel":
          this.rv.fuel = Math.min(this.rv.fuel, 12);
          break;
      }

      this.notify(
        `${event.title} ${event.solution}`,
        6
      );
    }

    const checkpoint =
      Math.floor(
        this.rv.distance / CONFIG.checkpointDistance
      ) * CONFIG.checkpointDistance;

    if (
      checkpoint > this.checkpoint &&
      checkpoint < CONFIG.finishDistance
    ) {
      this.checkpoint = checkpoint;
      this.notify(`Checkpoint reached: ${checkpoint} m`);
    }
  }

  fail(reason) {
    this.status = "failed";
    this.restartTimer = 4;

    this.message = reason;
    this.messageTime = 4;

    this.rv.speed = 0;
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
  }

  restart() {
    const d = this.checkpoint;

    this.body.setTranslation({
      x: roadCenter(d),
      y: terrainHeight(d) + 0.86,
      z: -d
    }, true);

    this.body.setLinvel({
      x: 0,
      y: 0,
      z: 0
    }, true);

    this.rv = {
      speed: 0,
      health: 100,
      fuel: 100,
      temperature: 40,
      distance: d,
      flat: false,
      overheating: false,
      roll: 0,
      pitch: 0
    };

    this.completedEvents = new Set(
      EVENTS
        .filter(e => e.distance < d)
        .map(e => e.distance)
    );

    this.spawnItems();

    for (const p of this.players.values()) {
      p.held = null;
      p.y = 0;
      p.vy = 0;
      p.input = { x: 0, z: 0 };
    }

    this.status = this.connectedCount() >= 2
      ? "playing"
      : "waiting";

    this.notify("Back on the road!");
  }

  tick() {
    this.cleanupPlayers();

    if (!this.connectedCount()) return;

    if (this.status === "failed") {
      this.restartTimer -= DT;

      if (this.restartTimer <= 0) {
        this.restart();
      }

      return;
    }

    if (this.status !== "playing") return;

    if (this.connectedCount() < 2) return;

    this.elapsed += DT;

    this.messageTime -= DT;

    if (this.messageTime <= 0) {
      this.message = "";
    }

    this.updatePlayers(DT);
    this.updateVehicle(DT);
    this.updateItems(DT);
    this.updateEvents();

    if (this.rv.health <= 0) {
      this.fail("THE RV IS DESTROYED!");
    } else if (this.rv.fuel <= 0) {
      this.fail("OUT OF FUEL!");
    } else if (this.rv.distance >= CONFIG.finishDistance) {
      this.status = "won";
      this.message = "DESERT COMPLETE!";
      this.rv.speed = 0;
    }
  }

  snapshot() {
    return {
      code: this.code,
      serverTime: Date.now(),

      status: this.status,
      message: this.message,

      checkpoint: this.checkpoint,
      restartTimer: this.restartTimer,

      elapsed: this.elapsed,

      rv: {
        ...this.rv,
        ...this.body.translation()
      },

      players: [...this.players.values()].map(p => ({
        id: p.id,
        name: p.name,
        color: p.color,
        role: p.role,

        connected: p.connected,

        x: p.x,
        y: p.y,
        z: p.z,

        held: p.held
      })),

      items: this.items
    };
  }

  destroy() {
    this.world.free();
  }
            }
