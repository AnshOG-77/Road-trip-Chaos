import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { randomBytes, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

import RAPIER from "@dimforge/rapier3d-compat";

import { Room } from "./Room.js";
import { CONFIG, COLORS } from "../shared/game.js";

await RAPIER.init();

const app = express();
const server = createServer(app);

const io = new Server(server, {
  transports: ["websocket", "polling"],
  maxHttpBufferSize: 16 * 1024
});

const rooms = new Map();

const clientPath = fileURLToPath(
  new URL("../client/dist/", import.meta.url)
);

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    rooms: rooms.size
  });
});

app.use(express.static(clientPath));

app.get("*", (req, res) => {
  res.sendFile("index.html", {
    root: clientPath
  });
});

function createCode() {
  let code;

  do {
    code = randomBytes(3)
      .toString("hex")
      .toUpperCase();
  } while (rooms.has(code));

  return code;
}

function cleanName(value) {
  return String(value || "Camper")
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .slice(0, 16) || "Camper";
}

io.on("connection", socket => {
  let room = null;
  let player = null;

  let packets = 0;

  const limiter = setInterval(() => {
    packets = 0;
  }, 1000);

  function enter(target, p) {
    room = target;
    player = p;

    socket.join(room.code);

    socket.emit("joined", {
      code: room.code,
      id: player.id,
      token: player.token
    });

    socket.emit("state", room.snapshot());
  }

  socket.on("join", (data = {}) => {
    if (room || ++packets > 80 || !data) return;

    const name = cleanName(data.name);

    const color = COLORS.includes(data.color)
      ? data.color
      : COLORS[0];

    let target;

    if (data.create === true) {
      if (rooms.size >= 100) {
        socket.emit("notice", "Server room limit reached.");
        return;
      }

      const code = createCode();

      target = new Room(code);
      rooms.set(code, target);
    } else {
      const code = String(data.code || "")
        .trim()
        .toUpperCase();

      target = rooms.get(code);
    }

    if (!target) {
      socket.emit("notice", "Room not found.");
      return;
    }

    const p = target.addPlayer(
      randomUUID(),
      name,
      color,
      randomUUID()
    );

    if (!p) {
      socket.emit("notice", "Room is full.");
      return;
    }

    enter(target, p);
  });

  socket.on("resume", (data = {}) => {
    if (room || !data || ++packets > 80) return;

    const target = rooms.get(data.code);

    const p = target?.reconnect(data.token);

    if (!p) {
      socket.emit("resumeFailed");
      return;
    }

    enter(target, p);
  });

  socket.on("input", data => {
    if (++packets > 80) return;

    room?.setInput(player?.id, data);
  });

  socket.on("action", action => {
    if (++packets > 80) return;
    if (typeof action !== "string") return;

    room?.action(player?.id, action);
  });

  socket.on("disconnect", () => {
    clearInterval(limiter);

    if (room && player) {
      room.disconnect(player.id);
    }
  });
});

// Fixed timestep with bounded catch-up.
const step = 1000 / CONFIG.tickRate;

let previous = performance.now();
let accumulator = 0;

setInterval(() => {
  const now = performance.now();

  accumulator += Math.min(100, now - previous);

  previous = now;

  while (accumulator >= step) {
    for (const room of rooms.values()) {
      room.tick();
    }

    accumulator -= step;
  }
}, 8);

// Network state is sent separately from physics updates.
setInterval(() => {
  for (const [code, room] of rooms) {
    if (room.connectedCount()) {
      io.to(code).volatile.emit("state", room.snapshot());
    }

    if (
      room.emptySince &&
      Date.now() - room.emptySince > 60000
    ) {
      room.destroy();
      rooms.delete(code);
    }
  }
}, 1000 / CONFIG.snapshotRate);

const PORT = Number(process.env.PORT) || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`ROAD TRIP CHAOS running on port ${PORT}`);
});
