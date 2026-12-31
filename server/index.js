// Kidnap 2026 — relay server
// A small, ordinary Node/Express/Socket.IO service. Deployable to any
// standard Node host (Render, Railway, Fly.io, a VPS, etc.) — no Windows
// dependency, no "same Wi-Fi" requirement. Replaces the old LAN-only
// HTTP-polling relay + .cmd launcher from the original prototype.
//
// The server never looks at message contents. It just relays events
// between the two roles ("participant" and "operator") inside a room,
// the same job the old WifiChannel / BroadcastChannel setup did, except
// it now works over the open internet via WebSockets.

import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import cors from "cors";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());

const PORT = process.env.PORT || 8787;
const CLIENT_DIST = path.join(__dirname, "..", "client", "dist");

// Serve the built React app in production (single deployable service).
app.use(express.static(CLIENT_DIST));
app.get("/healthz", (_req, res) => res.json({ ok: true }));
app.get("*", (_req, res) => {
  res.sendFile(path.join(CLIENT_DIST, "index.html"), (err) => {
    if (err) res.status(404).send("Build the client first: cd client && npm run build");
  });
});

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// room -> { participant: socketId|null, operator: socketId|null }
const rooms = new Map();

function roomState(code) {
  if (!rooms.has(code)) rooms.set(code, { participant: null, operator: null });
  return rooms.get(code);
}

io.on("connection", (socket) => {
  let joinedRoom = null;
  let joinedRole = null;

  socket.on("join", ({ room, role }) => {
    if (!room || !["participant", "operator"].includes(role)) return;
    joinedRoom = String(room).trim().toUpperCase();
    joinedRole = role;
    socket.join(joinedRoom);
    const state = roomState(joinedRoom);
    state[role] = socket.id;
    socket.to(joinedRoom).emit("peer-joined", { role });
    socket.emit("joined", { room: joinedRoom, role });
  });

  socket.on("relay", (payload) => {
    if (!joinedRoom) return;
    // Broadcast to everyone else in the room (mirrors BroadcastChannel's
    // "everyone but the sender" semantics).
    socket.to(joinedRoom).emit("relay", payload);
  });

  socket.on("disconnect", () => {
    if (!joinedRoom || !joinedRole) return;
    const state = roomState(joinedRoom);
    if (state[joinedRole] === socket.id) state[joinedRole] = null;
    socket.to(joinedRoom).emit("peer-left", { role: joinedRole });
    if (!state.participant && !state.operator) rooms.delete(joinedRoom);
  });
});

server.listen(PORT, () => {
  console.log(`Kidnap 2026 relay listening on port ${PORT}`);
});
