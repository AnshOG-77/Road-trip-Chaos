# ROAD TRIP CHAOS

A browser-based multiplayer cooperative RV adventure.

Version: 0.1.0 — Desert MVP

## Requirements

- Node.js 22+
- npm
- Modern WebGL-capable browser

## Installation

```bash
npm install
```

## Development

```bash
npm run dev
```

Open:

http://localhost:5173

The authoritative game server runs on port 3000.

## Testing multiplayer

1. Open the game in a browser.
2. Enter a nickname.
3. Create a room.
4. Copy the six-character room code.
5. Open a second browser or private browser window.
6. Join using the room code.
7. Drive and repair the RV together.

For phone testing, connect both devices to the same network
and open the development server using the computer's LAN IP.

## Production

```bash
npm run build
npm start
```

Open:

http://localhost:3000

## Controls

| Action | Desktop | Mobile |
|---|---|---|
| Accelerate | W | Joystick up |
| Brake | S | Joystick down |
| Steer | A/D | Joystick |
| Walk | WASD | Joystick |
| Grab / Drop | E | Grab |
| Use | F | Use |
| Throw | Q | Throw |
| Jump | Space | Jump |
| Take wheel | R | Drive |
| Camera | Drag mouse | Drag screen |
| Fullscreen | HUD button | HUD button |

## Repair items

- Spare Tyre: fixes a flat.
- Extinguisher: cools an overheating engine.
- Jerry Can: restores fuel.
- Toolbox: restores vehicle health.

Grab an item, then use it.

## Docker

```bash
docker build -t road-trip-chaos .
docker run --rm -p 3000:3000 road-trip-chaos
```

## Railway deployment

1. Commit the repository to GitHub.
2. Create a Railway project.
3. Deploy the GitHub repository.
4. Keep the root directory at the repository root.
5. Allow Railway to build the Dockerfile.
6. Generate a public domain for the service.
7. Open the generated domain.
8. Create a room and test a second client.

The server reads Railway's PORT environment variable.

Health endpoint:

GET /health

Keep the deployment at one replica until shared room
routing and multiplayer persistence have been implemented.

## Limitations

Rooms exist only in server memory.

Restarting the process removes active rooms.

The MVP uses simplified vehicle suspension, passenger
movement and item collision systems.

The Desert chapter is the only implemented chapter.
