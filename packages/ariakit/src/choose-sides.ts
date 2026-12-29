import { posix } from "node:path";
import type { Side } from "./merge.ts";
import type { Result } from "./protocol.ts";

/** The sides of the person, as in `UpdateOptions`. */
export interface SideOptions extends Record<Side, string[]> {
  isRetry?: boolean;
  rest?: Side;
}

/** Finds the side that the person chose for each conflict. */
export function chooseSides(
  paths: string[],
  options: SideOptions,
): Result<Map<string, Side>> {
  const sides = new Map<string, Side>();
  for (const side of ["mine", "new"] as const) {
    for (const name of options[side]) {
      const path = posix.normalize(name);
      const found = paths.includes(path)
        ? [path]
        : paths.filter((other) => posix.basename(other) === path);
      const [first, second] = found;
      if (!first) {
        if (options.isRetry) continue;
        const message = `There is no conflict in ${name}.`;
        return { ok: false, code: "REQUEST", message };
      }
      if (second) {
        const message = `More than one conflict is in a file with the name ${name}: ${found.join(", ")}.`;
        return { ok: false, code: "REQUEST", message };
      }
      if ((sides.get(first) ?? side) !== side) {
        const message = `Both sides were chosen for ${name}.`;
        return { ok: false, code: "REQUEST", message };
      }
      sides.set(first, side);
    }
  }
  if (options.rest) {
    for (const path of paths) {
      if (sides.has(path)) continue;
      sides.set(path, options.rest);
    }
  }
  return { ok: true, value: sides };
}
