export const CONFIG = {
  maxPlayers: 4,
  tickRate: 60,
  snapshotRate: 24,

  gravity: -20,

  vehicle: {
    topSpeed: 30,
    acceleration: 9,
    brake: 16,
    steering: 7,
    fuelPerMeter: 0.035,
    maxHealth: 100
  },

  roadWidth: 14,
  finishDistance: 1800,
  checkpointDistance: 450
};

export const ROLES = [
  "Driver",
  "Mechanic",
  "Navigator",
  "Gadget Guy"
];

export const COLORS = [
  "#ff713d",
  "#479bff",
  "#8ad66d",
  "#c07aff",
  "#ffcf43",
  "#ff668d"
];

export const ITEMS = {
  toolbox: {
    name: "Toolbox",
    color: 0xe94a3c,
    description: "Repairs structural damage"
  },

  fuel: {
    name: "Jerry Can",
    color: 0xffb42e,
    description: "Refills the fuel tank"
  },

  tyre: {
    name: "Spare Tyre",
    color: 0x242731,
    description: "Replaces a punctured tyre"
  },

  extinguisher: {
    name: "Extinguisher",
    color: 0xff3434,
    description: "Cools the overheating engine"
  }
};

export const EVENTS = [
  {
    distance: 180,
    type: "flat",
    title: "FLAT TYRE!",
    solution: "Use the Spare Tyre"
  },

  {
    distance: 520,
    type: "heat",
    title: "ENGINE OVERHEATING!",
    solution: "Use the Extinguisher"
  },

  {
    distance: 920,
    type: "fuel",
    title: "FUEL EMERGENCY!",
    solution: "Use the Jerry Can"
  },

  {
    distance: 1380,
    type: "flat",
    title: "ANOTHER FLAT!",
    solution: "Use the Spare Tyre"
  }
];

export const CHAPTERS = [
  {
    id: "desert",
    name: "Dust & Disaster",
    distance: 1800,
    sky: 0x87ceeb,
    ground: 0xe6b36c,
    road: 0x56505a
  }
];

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function terrainHeight(distance) {
  return (
    Math.sin(distance * 0.021) * 2.7 +
    Math.sin(distance * 0.057) * 0.65
  );
}

export function roadCenter(distance) {
  return (
    Math.sin(distance * 0.012) * 5 +
    Math.sin(distance * 0.005) * 3
  );
}

// Common movement rule for server movement and client prediction.
export function movePassenger(player, x, z, dt) {
  const length = Math.max(1, Math.hypot(x, z));

  player.x = clamp(
    player.x + x / length * 3.2 * dt,
    -1.05,
    1.05
  );

  player.z = clamp(
    player.z + z / length * 3.2 * dt,
    -2.25,
    2.25
  );
}
