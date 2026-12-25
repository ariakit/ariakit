import { setImmediate, setTimeout } from "node:timers/promises";

/**
 * Fails when something does not happen in time. A mark expects an error, and
 * the timeout of a whole test is not one.
 */
export async function waitAtMost<T>(
  seconds: number,
  getName: () => string,
  promise: Promise<T>,
) {
  const controller = new AbortController();
  const { signal } = controller;
  const end = setTimeout(seconds * 1000, undefined, { signal }).then(() => {
    throw new Error(`Waited ${seconds} seconds for ${getName()}`);
  });
  try {
    return await Promise.race([promise, end]);
  } finally {
    controller.abort();
  }
}

/** Asks as often as possible, because a command writes its files very fast. */
export async function waitUntil(name: string, check: () => boolean) {
  const end = performance.now() + 30_000;
  while (!check()) {
    if (performance.now() > end) throw new Error(`Waited too long for ${name}`);
    await setImmediate();
  }
}
