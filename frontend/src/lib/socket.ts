import { io, Socket } from "socket.io-client";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

let socket: Socket | null = null;

// One shared connection for the whole app. Not connected until a component asks for it.
// Socket.IO reconnects by itself, with a growing delay between attempts (1s up to 10s).
export function getSocket(): Socket {
  if (!socket) {
    socket = io(BASE, {
      autoConnect: false,
      // WebSocket only: with several backend instances this avoids needing sticky sessions.
      transports: ["websocket"],
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
    });
  }
  return socket;
}
