// Checks the types of each set of components, in the same way as a new project
// of Vite does. Each component alone, and in the project with all of them, must
// also take the same props as in our source.
import fs from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import type { Project, TestVersion } from "./projects.ts";
import { CommandError, run } from "./run.ts";
import { getCodeFiles, getText } from "./sets.ts";
import type { ComponentSet, ComponentSets } from "./sets.ts";

/**
 * TypeScript stops with "Excessive complexity" when one program has all sets.
 */
const SETS_PER_PROGRAM = 50;

const propsText = `import type { ComponentProps, JSXElementConstructor } from "react";

type Same<A, B> = [A] extends [B]
  ? [B] extends [A]
    ? true
    : false
  : false;

/**
 * An optional prop that takes only \`undefined\` is as good as one that is not
 * there.
 */
type Get<T, K> = K extends keyof T
  ? {} extends Pick<T, K>
    ? [T[K]] extends [null | undefined]
      ? "missing"
      : { optional: T[K] }
    : { required: T[K] }
  : "missing";

/** The props of a component, or the type of them. */
type Props<T> = T extends JSXElementConstructor<any> ? ComponentProps<T> : T;

type Diff<A, B> = {
  [K in keyof A | keyof B as Same<Get<A, K>, Get<B, K>> extends true
    ? never
    : K]: [Get<A, K>, Get<B, K>];
};

/** The props that are not the same in both, which must be none. */
export type OtherProps<A, B> = Diff<Props<A>, Props<B>>;
`;

/** Without an error for one of these, the types above find too little. */
const propsTestText = `import type { OtherProps } from "./props.ts";

interface OptionalProp {
  disabled?: boolean;
}

interface RequiredProp {
  disabled: boolean | undefined;
}

export const same: OtherProps<OptionalProp, OptionalProp> = {};
export const unused: OtherProps<{ disabled?: undefined }, {}> = {};
// @ts-expect-error The first one has no such prop.
export const missing: OtherProps<{}, OptionalProp> = {};
// @ts-expect-error The first one takes another value.
export const other: OtherProps<{ disabled?: string }, OptionalProp> = {};
// @ts-expect-error Only the first one is optional.
export const required: OtherProps<OptionalProp, RequiredProp> = {};
// @ts-expect-error Only the second one is optional.
export const optional: OtherProps<RequiredProp, OptionalProp> = {};
// @ts-expect-error The second one needs the prop.
export const needed: OtherProps<{}, { disabled: undefined }> = {};
`;

function write(dir: string, path: string, text: string) {
  const file = join(dir, path);
  fs.mkdirSync(dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

/** Code with an error for each component that takes other props. */
function getPropsTest({ model }: TestVersion, component: string) {
  const units = model.units.filter(({ module, exported, kind, name, code }) => {
    if (module !== `components/${component}.ariakit.react.tsx`) return false;
    if (!exported) return false;
    if (kind === "function") return /^[A-Z]/.test(name);
    // TypeScript finds fewer props for a component that has its style recipe as
    // a type parameter. Its type, such as `ButtonProps`, has all of them.
    return kind === "type" && /=\s*typeof \w+,?\s*>/.test(code.text);
  });
  const lines = units.map(({ kind, name }) => {
    const [own, source] = [".", "../source/components"].map((folder) => {
      const start = kind === "function" ? "typeof " : "";
      return `${start}import("${folder}/${component}.tsx").${name}`;
    });
    return `export const ${name}: OtherProps<${own}, ${source}> = {};`;
  });
  return `import type { OtherProps } from "../props.ts";\n\n${lines.join("\n")}\n`;
}

/** Writes a program for TypeScript, and returns its folder. */
function writeProgram(dir: string, sets: ComponentSet[]) {
  for (const { name, composition } of sets) {
    for (const file of getCodeFiles(composition)) {
      write(dir, `${name}/${file.path}`, getText(file));
    }
  }
  const config = {
    extends: "../../../tsconfig.app.json",
    // The project saves its own result there at the same time.
    compilerOptions: { incremental: false, tsBuildInfoFile: null },
    include: ["."],
  };
  write(dir, "tsconfig.json", JSON.stringify(config));
  return dir;
}

export async function checkSetTypes(
  { dir }: Project,
  version: TestVersion,
  { main, pairs }: ComponentSets,
) {
  const root = join(dir, "sets/types");
  const mainDir = writeProgram(join(root, "main"), main);
  write(mainDir, "props.ts", propsText);
  write(mainDir, "props.test.ts", propsTestText);
  for (const { name, components } of main) {
    for (const component of components) {
      const text = getPropsTest(version, component);
      write(mainDir, `${name}/${component}.test.ts`, text);
    }
  }
  for (const [path, text] of Object.entries(version.whole.texts)) {
    if (!/^(?:components|utils)\/.*\.tsx?$/.test(path)) continue;
    write(mainDir, `source/${path}`, text);
  }

  const programs = [mainDir];
  for (let i = 0; i < pairs.length; i += SETS_PER_PROGRAM) {
    const sets = pairs.slice(i, i + SETS_PER_PROGRAM);
    programs.push(writeProgram(join(root, `pairs-${i}`), sets));
  }
  const problems = new Set<string>();
  const work = async () => {
    for (;;) {
      const program = programs.shift();
      if (!program) return;
      const args = ["exec", "tsc", "--project", program, "--pretty", "false"];
      await run("pnpm", args, dir).catch((error: unknown) => {
        if (!(error instanceof CommandError)) throw error;
        const lines = error.message
          .split("\n")
          .filter((line) => line.includes("error TS"));
        if (!lines.length) throw error;
        for (const line of lines) {
          problems.add(line.replace(/^.*sets\/types\/[^/]+\//, ""));
        }
      });
    }
  };
  // Each one uses more than one processor.
  const count = Math.max(1, Math.floor(availableParallelism() / 2));
  await Promise.all(Array.from({ length: count }, work));
  return [...problems];
}
