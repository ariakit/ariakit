/**
 * Returns whether a value safely implements the iterable protocol.
 */
export function isIterable(value: unknown): value is Iterable<unknown> {
  // `Object` makes a property lookup safe for any value, such as `null`.
  return typeof Object(value)[Symbol.iterator] === "function";
}
