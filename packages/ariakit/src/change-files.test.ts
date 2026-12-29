import { describe, expect, test } from "vitest";
import { changeFiles } from "./change-files.ts";
import type { LeftCode, PlacedFiles } from "./change-files.ts";
import type { Side } from "./merge.ts";
import { splitCode } from "./split-code.ts";

const a = "ui/a.tsx";
const b = "ui/b.tsx";
const shared = "ui/shared.ts";

const gap = "function gap() {\n  return 1;\n}";
const hue = "function hue() {\n  return 2;\n}";

function getComponent(name: string, value: string) {
  return `export function ${name}() {\n  return ${value};\n}`;
}

/** Our files, with one piece for each statement below the imports. */
function placeFiles(files: Record<string, string[]>): PlacedFiles {
  const placed: PlacedFiles = { texts: {}, pieces: {} };
  for (const [path, statements] of Object.entries(files)) {
    const text = `${statements.join("\n\n")}\n`;
    placed.texts[path] = text;
    placed.pieces[path] = splitCode(path, text).blocks.map((block) => ({
      key: block.id,
      name: block.id,
      text: block.text,
      ...(block.exports.length ? { isExported: true } : {}),
    }));
  }
  return placed;
}

interface ChangeParams {
  base: Record<string, string[]>;
  next: Record<string, string[]>;
  /** The texts of the person, in place of the ones in `base`. */
  mine: Record<string, string>;
  /** Only for an update. With `ask`, nobody chose a side yet. */
  side?: Side | "ask";
  left?: LeftCode[];
  getStyles?: (text: string) => string[];
}

function getMine({ base, mine }: ChangeParams) {
  return { ...placeFiles(base).texts, ...mine };
}

function runChange({ side, left, getStyles, ...params }: ChangeParams) {
  const { base, next } = params;
  return changeFiles({
    base: placeFiles(base),
    getNext: async () => placeFiles(next),
    whole: {},
    mine: new Map(Object.entries(getMine(params))),
    forms: [],
    answer: "split",
    left,
    getStyles,
    chooseSides:
      side &&
      ((conflicts) => ({
        ok: true,
        value: new Map(
          conflicts.flatMap(({ path }) =>
            side === "ask" ? [] : [[path, side] as const],
          ),
        ),
      })),
  });
}

/** Returns the new text of each file, or the message of the failure. */
async function change(params: ChangeParams) {
  const texts: Record<string, string> = getMine(params);
  const result = await runChange(params);
  if (!result.ok) {
    return "failure" in result ? result.failure.message : result.edited;
  }
  for (const { path, text } of result.value.files) {
    texts[path] = text ?? "";
  }
  return texts;
}

describe("the exports of a person", () => {
  const base = { [a]: [gap, hue, getComponent("A", "gap() + hue()")] };
  const importLine = 'import { gap, hue } from "./shared.ts";';
  const next = {
    [a]: [importLine, getComponent("A", "gap() + hue()")],
    [b]: [importLine, getComponent("B", "gap() + hue()")],
    [shared]: [`export ${gap}`, `export ${hue}`],
  };

  test("follow our code to its new file, and to the one after that", async () => {
    const exported = [
      `export ${gap}`,
      `export ${hue}`,
      "export type Mine = 1;",
    ];
    const text = `${[...exported, getComponent("A", "gap() + hue()")].join("\n\n")}\n`;
    const first = await change({ base, next, mine: { [a]: text } });
    expect(first).toMatchObject({
      [a]: expect.stringContaining('export { gap, hue } from "./shared.ts";'),
      [shared]: placeFiles(next).texts[shared],
    });
    if (typeof first !== "object" || Array.isArray(first)) return;
    expect(first[a]).toContain("export type Mine = 1;");
    const { [shared]: statements = [], ...others } = next;
    const last = Object.entries(others).map(([path, statements]) => [
      path,
      statements.map((text) => text.replace("./shared.ts", "./last.ts")),
    ]);
    const second = await change({
      base: next,
      next: { ...Object.fromEntries(last), "ui/last.ts": statements },
      // Two lines from one module are two statements.
      mine: {
        [a]: (first[a] ?? "").replace(
          'export { gap, hue } from "./shared.ts";',
          'export { gap } from "./shared.ts";\nexport { hue as tone } from "./shared.ts";',
        ),
      },
    });
    expect(second).toMatchObject({
      [a]: expect.stringMatching(
        /export \{ gap \} from "\.\/last\.ts";\n+export \{ hue as tone \} from "\.\/last\.ts";/,
      ),
      [shared]: "",
    });
  });

  test("are there only once when the person has a list", async () => {
    const mine = `${[gap, getComponent("A", "gap()")].join("\n\n")}\n\nexport { gap };\n`;
    const files = await change({
      base: { [a]: [gap, getComponent("A", "gap()")] },
      next: {
        [a]: [`export ${gap}`, getComponent("A", "gap()")],
        [b]: ['import { gap } from "./a.tsx";', getComponent("B", "gap()")],
      },
      mine: { [a]: mine },
    });
    expect(files).toMatchObject({ [a]: mine });
  });

  test("replace our code also with one line for each name", async () => {
    const files = await change({
      base: {
        [a]: ["export interface AProps {}", getComponent("A", "1")],
      },
      next: {
        [a]: ["export interface AProps {}", getComponent("A", "1")],
        [b]: [
          'import type { AProps } from "./a.tsx";',
          'import { A } from "./a.tsx";',
          "export function B(props: AProps) {\n  return A(props);\n}",
        ],
      },
      mine: {
        [a]: 'export { A } from "../mine.tsx";\nexport type { AProps } from "../mine.tsx";\n',
      },
    });
    expect(files).toMatchObject({
      [a]: 'export { A } from "../mine.tsx";\nexport type { AProps } from "../mine.tsx";\n',
    });
  });

  test("keep a helper that the new version does not have", async () => {
    const files = await change({
      base: {
        [a]: ['import { gap } from "./shared.ts";', getComponent("A", "gap()")],
        [shared]: [`export ${gap}`, `export ${hue}`],
      },
      next: { [a]: [getComponent("A", "2")], [shared]: [`export ${hue}`] },
      mine: {
        [a]: `${getComponent("A", "3")}\n\nexport { gap } from "./shared.ts";\n`,
      },
      side: "new",
    });
    expect(files).toMatchObject({
      [a]: `${getComponent("A", "2")}\n\nexport { gap } from "./shared.ts";\n`,
      [shared]: expect.stringContaining(`export ${gap}`),
    });
  });

  test("keep our export when only another file of the person needs it", async () => {
    const base = {
      [a]: [getComponent("A", "1")],
      [b]: ['import { gap } from "./shared.ts";', getComponent("B", "gap()")],
      [shared]: [`export ${gap}`, getComponent("C", "gap()")],
    };
    const next = { ...base, [b]: [getComponent("B", "1")] };
    const line = 'export { gap } from "./shared.ts";';
    const files = await change({
      base,
      next: { ...next, [shared]: [gap, getComponent("C", "gap()")] },
      mine: { [a]: `${getComponent("A", "1")}\n\n${line}\n` },
    });
    expect(files).toMatchObject({
      [a]: `${getComponent("A", "1")}\n\n${line}\n`,
      [shared]: placeFiles(base).texts[shared],
    });
  });

  test("a line for all names of a module hides no missing export", async () => {
    const statements = ['type Tone = "red";', gap, getComponent("A", "gap()")];
    const text = `${statements.join("\n\n").replace("gap()", "gap(tone?: Tone)")}\n`;
    const files = await change({
      base: { [a]: [gap, getComponent("A", "gap()")] },
      next: {
        [a]: ['import { gap } from "./shared.ts";', getComponent("A", "gap()")],
        [shared]: [`export ${gap}`],
      },
      mine: { [a]: `${text}\nexport * from "../mine.ts";\n` },
    });
    expect(files).toMatchObject({
      [a]: expect.stringContaining('export type Tone = "red";'),
      [shared]: expect.stringContaining('import type { Tone } from "./a.tsx";'),
    });
  });
});

test("an edit can import a file that has another ending now", async () => {
  const importLine = 'import { gap } from "./gap";';
  const component = getComponent("A", "gap()");
  const mine = [
    'import * as all from "./gap";',
    importLine,
    component,
    "export const mine = all.gap;",
  ].join("\n\n");
  const texts = await change({
    base: { [a]: [importLine, component], "ui/gap.ts": [`export ${gap}`] },
    next: { [a]: [importLine, component], "ui/gap.tsx": [`export ${gap}`] },
    mine: { [a]: mine },
  });
  expect(texts).toMatchObject({
    [a]: expect.stringContaining("export const mine = all.gap;"),
    "ui/gap.ts": "",
    "ui/gap.tsx": `export ${gap}\n`,
  });
});

test("says that a moved helper does not use the import of the person", async () => {
  const helper = "function gap() {\n  return tone();\n}";
  const importTone = 'import { tone } from "tone";';
  const component = getComponent("A", "gap()");
  const next = {
    [a]: ['import { gap } from "./shared.ts";', component],
    [shared]: [importTone, `export ${helper}`],
  };
  const ownImport = 'import { tone } from "../tone";';
  const result = await runChange({
    base: { [a]: [importTone, helper, component] },
    next,
    mine: { [a]: [ownImport, helper, component].join("\n\n") },
  });
  expect(result).toMatchObject({
    ok: true,
    value: { unusedNames: [{ name: "tone", path: a, home: shared }] },
  });
  // Only the helper goes to another file, and what uses it stays.
  const own = await runChange({
    base: { [a]: [gap, component] },
    next: {
      [a]: ['import { gap } from "./shared.ts";', component],
      [b]: ['import { gap } from "./shared.ts";', getComponent("B", "gap()")],
      [shared]: [`export ${gap}`],
    },
    mine: { [a]: `import { gap } from "../gap";\n\n${component}\n` },
  });
  expect(own).toMatchObject({ ok: true, value: { unusedNames: [] } });
  // The whole file can have another name.
  const file = await runChange({
    base: { "ui/gap.ts": [importTone, `export ${helper}`] },
    next: { "ui/gap.tsx": [importTone, `export ${helper}`] },
    mine: { "ui/gap.ts": `${ownImport}\n\nexport ${helper}\n` },
  });
  expect(file).toMatchObject({
    ok: true,
    value: {
      unusedNames: [{ name: "tone", path: "ui/gap.ts", home: "ui/gap.tsx" }],
    },
  });
});

test("brings back a helper that the new lines of an edited piece call", async () => {
  const getText = (first: string, last: string) =>
    `export function A() {\n  const first = ${first};\n  const two = 2;\n  const three = 3;\n  const four = 4;\n  const last = ${last};\n  return [first, two, three, four, last];\n}`;
  const base = { [a]: [gap, getText("gap()", "5")] };
  const next = { [a]: [gap, getText("gap()", "gap() + 5")] };
  const mine = placeFiles(base).texts[a]?.replaceAll("gap", "myGap") ?? "";
  for (const side of ["mine", "new"] as const) {
    expect(await change({ base, next, mine: { [a]: mine }, side })).toEqual({
      [a]: expect.stringMatching(
        /function gap\(\) \{[\s\S]+const last = gap\(\) \+ 5;/,
      ),
    });
  }
});

test("says that a shared helper with an edit is gone", async () => {
  const importLine = 'import { gap } from "./shared.ts";';
  const mine = `export ${gap}\n`.replace("1", "2");
  const result = await runChange({
    base: {
      [a]: [importLine, getComponent("A", "gap()")],
      [shared]: [`export ${gap}`],
    },
    next: { [a]: [getComponent("A", "1")] },
    mine: { [shared]: mine },
    side: "mine",
  });
  expect(result).toMatchObject({
    ok: true,
    value: { goneHelpers: [{ name: "gap", path: shared }] },
  });
});

test("shows all of a rule when only one bracket has a conflict", async () => {
  const css = "ui/a.css";
  const getRule = (first: string, last = "") =>
    `@utility ui-a {\n  color: red;\n${first}  margin: 0;\n  top: 0;\n  left: 0;\n${last}  bottom: 0;\n}`;
  const old = getRule("  gap: 1px;\n");
  const rule = getRule("  @variant ui-b {\n    gap: 1px;\n", "  }\n");
  const mine = getRule("  gap: 3px;\n");
  const params = { base: { [css]: [old] }, next: { [css]: [rule] } };
  for (const [side, text] of [
    ["mine", mine],
    ["new", rule],
  ] as const) {
    expect(
      await change({ ...params, mine: { [css]: `${mine}\n` }, side }),
    ).toEqual({ [css]: `${text}\n` });
  }
});

test("keeps the styles that the code of the person uses", async () => {
  const css = "ui/a.css";
  const [gone = "", other = ""] = ["gone", "other"].map(
    (name) => `@utility ui-${name} {\n  color: red;\n}`,
  );
  const base = {
    [a]: [getComponent("A", '"ui-gone"')],
    [css]: [gone, other],
  };
  const next = { [a]: [getComponent("A", "1")], [css]: [other] };
  const getStyles = (text: string) =>
    ["ui-gone", "ui-other"].flatMap((name) =>
      text.includes(name) ? `@utility ${name}` : [],
    );
  // In a line of ours that they changed, and in a rule of their own.
  const line = `${getComponent("A", '"ui-gone mine"')}\n`;
  const rule = `${gone}\n\n${other}\n\n.mine {\n  @apply ui-gone;\n}\n`;
  expect(
    await change({ base, next, mine: { [a]: line }, side: "mine", getStyles }),
  ).toEqual({ [a]: line, [css]: `${gone}\n\n${other}\n` });
  expect(
    await change({
      base,
      next,
      mine: { [css]: rule },
      side: "mine",
      getStyles,
    }),
  ).toMatchObject({ [css]: rule });
  expect(
    await change({ base, next, mine: { [a]: line }, side: "new", getStyles }),
  ).toMatchObject({ [css]: `${other}\n` });
});

test("a changed selector is an edit, also without a formatter", async () => {
  const css = "ui/a.css";
  const sharedCss = "ui/shared.css";
  const rule = "@utility ui-a {\n  &[data-text] {\n    color: red;\n  }\n}";
  const other = "@utility ui-b {\n  color: red;\n}";
  const mine = rule.replace("&[data-text]", "& [data-text]");
  const base = { [css]: [rule, other] };
  // The rule stays in its file, or it goes to another one.
  expect(
    await change({
      base,
      next: { [css]: [rule] },
      mine: { [css]: `${mine}\n` },
    }),
  ).toEqual({ [css]: `${mine}\n` });
  expect(
    await change({
      base,
      next: { [css]: [other], [sharedCss]: [rule] },
      mine: { [css]: `${mine}\n\n${other}\n` },
    }),
  ).toEqual({ [css]: `${other}\n`, [sharedCss]: `${mine}\n` });
  // Without its last bracket, this file has a syntax error.
  await expect(
    change({
      base: { [a]: [gap, getComponent("A", "gap()")] },
      next: { [a]: [getComponent("A", "1")] },
      mine: { [a]: `${gap}\n\n${getComponent("A", "gap(")}\n` },
    }),
  ).rejects.toThrow("ui/a.tsx has a syntax error in line 6");
});

test("keeps the imports of a stylesheet above its other lines", async () => {
  const css = "ui/ui.css";
  const [line, source] = ['@import "tailwind";', '@source ".";'];
  const rule = "a {\n  color: red;\n}";
  const getText = (...head: string[]) => `${head.join("\n")}\n\n${rule}\n`;
  for (const own of [`/* Mine */\n${line}`, `${line} /* Mine */`]) {
    const files = await change({
      base: { [css]: [`${line}\n${source}`, rule] },
      next: { [css]: [`${line}\n${source}\n@source "..";`, rule] },
      mine: { [css]: getText(own, source) },
    });
    expect(files).toEqual({ [css]: getText(own, source, '@source "..";') });
  }
});

describe("a rule that the person deleted", () => {
  const css = "ui/a.css";
  const sharedCss = "ui/shared.css";
  const [first, second] = ["first", "second"].map(
    (name) => `@utility ui-${name} {\n  color: red;\n}`,
  );
  const base = { [css]: [first ?? "", second ?? ""] };

  test("is there for a component that needs it in another file", async () => {
    const own = `${first}\n\n.mine {\n  color: blue;\n}\n`;
    const files = await change({
      base,
      next: { [css]: [first ?? ""], [sharedCss]: [second ?? ""] },
      mine: { [css]: own },
    });
    expect(files).toEqual({ [css]: own, [sharedCss]: `${second}\n` });
  });

  test("stays away with all others of its file", async () => {
    const files = await change({
      base,
      next: { [css]: [second ?? ""], [sharedCss]: [first ?? ""] },
      mine: { [css]: "" },
    });
    expect(files).toEqual({ [css]: "", [sharedCss]: `${first}\n` });
  });
});

test("shows a conflict that has a new variable of ours", async () => {
  const getText = (first: string, last: string) =>
    `export function A() {\n  const one = 1;\n${first}  const two = 2;\n  const three = 3;\n  const four = 4;\n  return ${last};\n}`;
  const files = {
    base: { [a]: [gap, getText("", "one")] },
    // Another file has the same name, which has nothing to do with it.
    next: {
      [a]: [gap, getText("  const hue = gap();\n", "[one, hue]")],
      [shared]: [`export ${hue}`],
    },
    mine: { [a]: `${gap}\n\n${getText("  const mine = 1;\n", "one")}\n` },
  };
  for (const side of ["mine", "ask"] as const) {
    expect(await change({ ...files, side })).toMatchObject({
      [a]: `${gap}\n\n${getText("  const mine = 1;\n", "[one, hue]")}\n`,
    });
  }
  expect(await change({ ...files, side: "new" })).toMatchObject({
    [a]: placeFiles(files.next).texts[a],
  });
});

test("a component that stays has each export only once", async () => {
  // The new version has the helper in another file.
  const mine = `export ${gap}\n\n${getComponent("A", "gap()")}\n`;
  const files = await change({
    base: { [a]: [gap, getComponent("A", "gap()")] },
    next: { [b]: [gap, getComponent("B", "gap()")] },
    mine: { [a]: mine },
    left: ["gap", "A"].map((key) => ({ key, path: a, component: "a" })),
    side: "mine",
  });
  expect(files).toMatchObject({ [a]: mine });
});

describe("stops before it breaks the code of a person", () => {
  test("but only after the person chose a side", async () => {
    const files = {
      base: { [a]: [gap, getComponent("A", "gap()")] },
      next: {
        [a]: [
          'import { gap } from "./shared.ts";',
          getComponent("A", "-gap()"),
        ],
        [shared]: [`export ${gap}`],
      },
      mine: {
        [a]: `export default ${gap}\n\n${getComponent("A", "+gap()")}\n`,
      },
    };
    expect(await change({ ...files, side: "mine" })).toMatch(
      "ui/a.tsx would lose its default export",
    );
    expect(await change({ ...files, side: "ask" })).toBeTypeOf("object");
  });

  test("when files would import each other in a circle", async () => {
    // Our text of the edited file is the same in both versions.
    const component = getComponent("A", "1");
    const importA = 'import { A } from "./a.tsx";';
    expect(
      await change({
        base: { [a]: [component], [b]: [getComponent("B", "2")] },
        next: { [a]: [component], [b]: [importA, getComponent("B", "A()")] },
        mine: {
          [a]: `import { B } from "./b.tsx";\n\n${component}\n\nexport const own = B();\n`,
        },
        side: "mine",
      }),
    ).toMatch("ui/a.tsx would import B from ui/b.tsx, and ui/b.tsx needs");
  });

  test("when a default export would be gone", async () => {
    const base = { [a]: [gap, getComponent("A", "gap()")] };
    expect(
      await change({
        base,
        next: {
          [a]: [
            'import { gap } from "./shared.ts";',
            getComponent("A", "gap()"),
          ],
          [shared]: [`export ${gap}`],
        },
        mine: {
          [a]: `export default ${gap}\n\n${getComponent("A", "gap()")}\n`,
        },
      }),
    ).toBe(
      "ui/a.tsx would lose its default export, which you added. Put that export into a file of your own first.",
    );
  });
});
