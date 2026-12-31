type Handler<E> =
  | ((event: E) => void)
  | { 0: (data: any, event: E) => void; 1: any };

/** Calls a Solid event handler, including the bound [handler, data] form. */
export function callEvent<E extends Event>(
  handler: Handler<E> | undefined,
  event: E,
) {
  if (typeof handler === "function") {
    handler(event);
  } else if (handler) {
    handler[0](handler[1], event);
  }
}
