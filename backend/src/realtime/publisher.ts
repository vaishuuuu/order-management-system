import { Order } from "../modules/orders/orders.repository";
import { getIO, ROOM_ALL, storeRoom } from "./socket";

export type OrderEvent = "order:created" | "order:updated";

// The only place the rest of the app talks to Socket.IO.
// Services call this after the database write has succeeded, and know nothing else about sockets.
// Chaining .to().to() sends to the union of both rooms, so a client in both gets the event once.
export function publishOrderEvent(event: OrderEvent, order: Order) {
  getIO()?.to(storeRoom(order.store_id)).to(ROOM_ALL).emit(event, order);
}
