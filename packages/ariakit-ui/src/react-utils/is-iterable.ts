/**
 * Returns whether a value safely implements the iterable protocol.
 */
export function isIterable(value: unknown): value is Iterable<unknown> {
  if (value == null) return false;
  // Any other value allows a property lookup, even a string or a number.
  const maybeIterable = value as Partial<Iterable<unknown>>;
  return typeof maybeIterable[Symbol.iterator] === "function";
}
