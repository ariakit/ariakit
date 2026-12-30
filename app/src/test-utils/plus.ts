import { join } from "node:path";
import { hasPlusExamples } from "#app/lib/plus-folder.ts";

const hasPlus = hasPlusExamples(join(import.meta.dirname, ".."));

/**
 * The arguments of `test.skip` for a test that needs the private folder, at the
 * top of a file or in the test. Without the folder, the site has no Code Block
 * for its code and no Pattern for its intros, and it leaves out some examples.
 */
export const withoutPlus = [!hasPlus, "It needs app/src/plus"] as const;
