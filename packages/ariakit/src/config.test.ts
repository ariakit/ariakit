import { expect, test } from "vitest";
import { formatConfig, normalizeFolder, readConfig } from "./config.ts";
import { isGitConflict } from "./next-steps.ts";
import type { ProjectConfig } from "./protocol.ts";
import { createFolder } from "./test-utils/project.ts";

const config: ProjectConfig = {
  format: 1,
  version: "2026-12-15",
  css: "src/index.css",
  earlier: ["2026-12-01"],
  folders: {
    examples: "src/components",
    components: "src/components/ui",
    styles: "src/components/ui",
    utils: "src/components/ui/utils",
  },
  endings: "keep",
  useClient: false,
  files: ["components/button.tsx", "styles/ui.css"],
};

const text = `{
  "format": 1,
  "version": "2026-12-15",
  "css": "src/index.css",
  "earlier": [
    "2026-12-01"
  ],
  "folders": {
    "examples": "src/components",
    "components": "src/components/ui",
    "styles": "src/components/ui",
    "utils": "src/components/ui/utils"
  },
  "endings": "keep",
  "useClient": false,
  "files": [
    "components/button.tsx",
    "styles/ui.css"
  ]
}
`;

test("writes and reads ariakit.json", () => {
  using folder = createFolder();
  const files = [...config.files].reverse();
  expect(formatConfig({ ...config, files })).toBe(text);
  folder.write("ariakit.json", text);
  expect(readConfig(folder.path)).toEqual({ ok: true, value: config });
});

test("writes and reads the files with the lines of the person", () => {
  using folder = createFolder();
  expect(formatConfig({ ...config, mine: [] })).toBe(text);
  const mine: ProjectConfig["mine"] = ["styles/ui.css", "components/edge.ts"];
  const mineText = text.replace(
    /\n}\n$/,
    `,
  "mine": [
    "components/edge.ts",
    "styles/ui.css"
  ]
}
`,
  );
  expect(formatConfig({ ...config, mine })).toBe(mineText);
  folder.write("ariakit.json", mineText);
  expect(readConfig(folder.path)).toEqual({
    ok: true,
    value: { ...config, mine: [...mine].sort() },
  });
});

test("writes and reads the files that stayed in an earlier version", () => {
  using folder = createFolder();
  expect(formatConfig({ ...config, pinned: {} })).toBe(text);
  const pinned: ProjectConfig["pinned"] = {
    "styles/ui.css": "2026-12-15",
    "components/edge.ts": "2026-12-01",
  };
  const pinnedText = text.replace(
    /\n}\n$/,
    `,
  "pinned": {
    "components/edge.ts": "2026-12-01",
    "styles/ui.css": "2026-12-15"
  }
}
`,
  );
  expect(formatConfig({ ...config, pinned })).toBe(pinnedText);
  folder.write("ariakit.json", pinnedText);
  expect(readConfig(folder.path)).toEqual({
    ok: true,
    value: { ...config, pinned },
  });
});

test("a project without ariakit.json is no error", () => {
  using folder = createFolder();
  expect(readConfig(folder.path)).toEqual({ ok: true, value: null });
  expect(readConfig(`${folder.path}/nothing`)).toEqual({
    ok: true,
    value: null,
  });
});

test.each([
  ["a missing comma", '"format": 1,', '"format": 1', 3],
  ["a comment", '  "css"', '  // Mine.\n  "css"', 4],
  ["an unknown field", '  "css"', '  "color": "red",\n  "css"', 4],
  ["an unknown folder", '    "utils"', '    "pages": "a",\n    "utils"', 12],
  ["a missing field", '  "css": "src/index.css",\n', "", 1],
  ["a wrong type", '"useClient": false', '"useClient": "no"', 15],
  ["a stylesheet that is no CSS", '"src/index.css"', '"src/index.tsx"', 4],
  ["a folder outside", '"src/components/ui/utils"', '"../utils"', 12],
  ["an absolute folder", '"src/components/ui/utils"', '"/utils"', 12],
  ["a folder with \\", '"src/components/ui/utils"', '"src\\\\utils"', 12],
  ["equal folders", '"src/components/ui/utils"', '"./src/components/UI/"', 12],
  ["a strange file", '"styles/ui.css"', '"styles/../ui.css"', 18],
  ["an example", '"styles/ui.css"', '"examples/dialog.tsx"', 18],
])("says the line of %s", (_name, before, after, line) => {
  using folder = createFolder();
  expect(text).toContain(before);
  folder.write("ariakit.json", text.replace(before, after));
  const result = readConfig(folder.path);
  expect(result).toMatchObject({ ok: false, code: "CONFIG" });
  if (result.ok) return;
  expect(result.message).toMatch(
    new RegExp(`^ariakit\\.json is broken\\. Line ${line}: .+\\.$`),
  );
});

test("says what to keep in a Git conflict", () => {
  using folder = createFolder();
  const version = '  "version": "2026-12-15",';
  expect(text).toContain(version);
  const conflict = [
    "<<<<<<< HEAD",
    version.replace("15", "01"),
    "=======",
    version,
    ">>>>>>> menu",
  ].join("\n");
  folder.write("ariakit.json", text.replace(version, conflict));
  const failure = readConfig(folder.path);
  if (failure.ok) throw new Error("The file has a conflict");
  expect(failure).toEqual({
    ok: false,
    code: "CONFIG",
    message:
      'ariakit.json has a Git conflict in line 3. Keep the "files" and the "pinned" of both sides. If the "version" is different too, keep the older one, and then run update.',
  });
  expect(isGitConflict(failure)).toBe(true);
});

test("refuses a file of a newer program", () => {
  using folder = createFolder();
  const newText = text.replace('"format": 1', '"format": 2');
  folder.write("ariakit.json", newText.replace("endings", "imports"));
  expect(readConfig(folder.path)).toEqual({
    ok: false,
    code: "UPGRADE",
    message: "A newer version of ariakit wrote ariakit.json.",
    data: { command: "npx ariakit@latest" },
  });
});

test.each([
  ["src/ui", "src/ui"],
  ["./src/ui/", "src/ui"],
  ["src//ui", "src/ui"],
  [".", "."],
  ["./", "."],
])("normalizes the folder %s", (path, expected) => {
  expect(normalizeFolder(path)).toBe(expected);
});
