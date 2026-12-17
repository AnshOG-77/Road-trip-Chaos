import { io } from "socket.io-client";

import { Graphics } from "./graphics.js";
import { Controls } from "./controls.js";

import {
  CONFIG,
  ITEMS,
  COLORS,
  movePassenger
} from "../../shared/game.js";

const $ = id => document.getElementById(id);

const socket = io({
  reconnection: true,
  reconnectionDelay: 500,
  reconnectionDelayMax: 3000
});

const graphics = new Graphics($("game"));

let state = null;
let localId = null;

let selectedColor = COLORS[0];

let predicted = null;
let previousRole = null;

let autoQuality = true;
let joined = false;

let lastStateAt = 0;

const controls = new Controls(
  $("game"),
  graphics,

  action => {
    if (socket.connected && joined) {
      socket.emit("action", action);
    }
  }
);

// Character color selection.
for (const color of COLORS) {
  const button = document.createElement("button");

  button.style.background = color;

  button.setAttribute("aria-label", `Select ${color}`);

  if (color === selectedColor) {
    button.classList.add("selected");
  }

  button.addEventListener("click", () => {
    selectedColor = color;

    for (const child of $("colors").children) {
      child.classList.remove("selected");
    }

    button.classList.add("selected");
  });

  $("colors").appendChild(button);
}

function join(create) {
  if (!socket.connected) {
    $("notice").textContent = "Connecting to server...";
    return;
  }

  $("notice").textContent = "Joining...";

  socket.emit("join", {
    create,

    name: $("name").value,
    code: $("code").value.toUpperCase(),
    color: selectedColor
  });
}

$("create").onclick = () => join(true);
$("join").onclick = () => join(false);

$("restart").onclick = () => {
  socket.emit("action", "restart");
};

socket.on("connect", () => {
  let saved;

  try {
    saved = JSON.parse(
      sessionStorage.getItem("rtc-session")
    );
  } catch {
    saved = null;
  }

  if (saved) {
    socket.emit("resume", saved);
  } else {
    $("notice").textContent = "";
  }
});

socket.on("joined", data => {
  localId = data.id;

  sessionStorage.setItem(
    "rtc-session",
    JSON.stringify({
      token: data.token,
      code: data.code
    })
  );

  joined = true;

  $("menu").hidden = true;
  $("hud").hidden = false;

  $("roomCode").textContent = `ROOM ${data.code}`;

  controls.enabled = true;
});

socket.on("resumeFailed", () => {
  sessionStorage.removeItem("rtc-session");

  joined = false;
  localId = null;
  state = null;
  predicted = null;

  controls.enabled = false;

  $("menu").hidden = false;
  $("hud").hidden = true;

  $("notice").textContent =
    "Previous session expired. Join another room.";
});

socket.on("notice", message => {
  $("notice").textContent = message;
});

socket.on("disconnect", () => {
  joined = false;

  if (state) {
    showOverlay(
      "CONNECTION LOST",
      "Trying to reconnect...",
      false
    );
  }
});

socket.on("connect_error", () => {
  $("notice").textContent = "Server unavailable. Retrying...";
});

socket.on("state", next => {
  state = next;

  lastStateAt = performance.now();

  const player = state.players.find(p => p.id === localId);

  if (!player) return;

  if (!predicted || previousRole !== player.role) {
    predicted = {
      x: player.x,
      z: player.z
    };
  } else {
    // Lightweight server correction for local movement.
    const error = Math.hypot(
      predicted.x - player.x,
      predicted.z - player.z
    );

    const correction = error > 0.8 ? 1 : 0.35;

    predicted.x +=
      (player.x - predicted.x) * correction;

    predicted.z +=
      (player.z - predicted.z) * correction;
  }

  previousRole = player.role;

  updateHUD(player);
});

function showOverlay(title, text, restart) {
  $("overlay").hidden = false;

  $("overlayTitle").textContent = title;
  $("overlayText").textContent = text;

  $("restart").hidden = !restart;
}

function updateHUD(player) {
  const r = state.rv;

  $("distance").textContent =
    `${Math.floor(r.distance)} / ${CONFIG.finishDistance} m`;

  $("progress").max = CONFIG.finishDistance;
  $("progress").value = r.distance;

  $("speed").textContent =
    `${Math.round(r.speed * 3.6)} KM/H`;

  $("fuel").value = r.fuel;
  $("health").value = r.health;
  $("temperature").value = r.temperature;

  const warnings = [];

  if (r.flat) {
    warnings.push("FLAT TYRE");
  }

  if (r.overheating) {
    warnings.push("ENGINE OVERHEATING");
  }

  if (r.fuel < 20) {
    warnings.push("LOW FUEL");
  }

  $("alert").textContent =
    state.message || warnings.join(" · ");

  const crewText = state.players.map(p => {
    const me = p.id === localId ? "★ " : "";

    const disconnected = p.connected ? "" : " (offline)";

    return `${me}${p.name} · ${p.role}${disconnected}`;
  });

  $("crew").style.whiteSpace = "pre-line";
  $("crew").textContent = crewText.join("\n");

  const held = state.items.find(
    item => item.id === player.held
  );

  if (held) {
    const cooldown = held.cooldown > 0
      ? ` · ${Math.ceil(held.cooldown)}s`
      : "";

    $("hint").textContent =
      `${ITEMS[held.type].name}${cooldown} · Use / Throw`;
  } else if (player.role === "Driver") {
    $("hint").textContent =
      "DRIVER · Stay on the road!";
  } else {
    let nearest = null;
    let nearestDistance = 1.65;

    for (const item of state.items) {
      if (item.owner !== null) continue;

      const distance = Math.hypot(
        item.x - player.x,
        item.z - player.z,
        item.y - player.y
      );

      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = item;
      }
    }

    $("hint").textContent = nearest
      ? `Grab ${ITEMS[nearest.type].name}`
      : `${player.role} · Find a repair item`;
  }

  const online = state.players.filter(p => p.connected).length;

  if (state.status === "waiting") {
    showOverlay(
      `ROOM ${state.code}`,
      "Share this code with a friend. Two players required.",
      false
    );
  } else if (state.status === "failed") {
    showOverlay(
      state.message,
      `Restarting checkpoint in ${Math.ceil(state.restartTimer)}...`,
      false
    );
  } else if (state.status === "won") {
    showOverlay(
      "DESERT COMPLETE!",
      `You survived ${Math.floor(state.elapsed)} seconds of chaos.`,
      true
    );
  } else if (online < 2) {
    showOverlay(
      "CREW MEMBER MISSING",
      `Waiting for a friend to join room ${state.code}`,
      false
    );
  } else {
    $("overlay").hidden = true;
  }
}

// Input packets are independent of rendering frequency.
setInterval(() => {
  if (!joined || !socket.connected) return;

  socket.volatile.emit(
    "input",
    controls.read()
  );
}, 1000 / 30);

$("quality").onclick = () => {
  autoQuality = false;

  graphics.setQuality(!graphics.lowQuality);

  $("quality").textContent =
    graphics.lowQuality ? "LOW" : "HIGH";
};

let lastFrame = performance.now();

let qualityTimer = 0;
let frames = 0;

function frame(now) {
  requestAnimationFrame(frame);

  const dt = Math.min(
    0.05,
    (now - lastFrame) / 1000
  );

  lastFrame = now;

  const player = state?.players.find(
    p => p.id === localId
  );

  if (
    joined &&
    predicted &&
    player &&
    player.role !== "Driver" &&
    state.status === "playing" &&
    state.players.filter(p => p.connected).length >= 2 &&
    now - lastStateAt < 300
  ) {
    const input = controls.read();

    movePassenger(
      predicted,
      input.x,
      input.z,
      dt
    );
  }

  graphics.update(
    state,
    localId,
    predicted,
    dt,
    now / 1000
  );

  qualityTimer += dt;
  frames++;

  // Basic automatic graphics downshift.
  if (qualityTimer >= 3) {
    const fps = frames / qualityTimer;

    if (
      autoQuality &&
      fps < 35 &&
      !graphics.lowQuality
    ) {
      graphics.setQuality(true);

      $("quality").textContent = "LOW";
    }

    qualityTimer = 0;
    frames = 0;
  }
}

requestAnimationFrame(frame);
