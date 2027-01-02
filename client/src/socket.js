import { io } from "socket.io-client";

// In dev, Vite proxies /socket.io to the local relay server (see vite.config.js).
// In production, the client is served BY the same server that hosts the
// relay, so connecting with no URL means "same origin" — this is what
// makes the whole thing a single deployable website instead of a LAN setup.
let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io({ autoConnect: false, transports: ["websocket", "polling"] });
  }
  return socket;
}
