import { expect, test } from "vitest";
import { formatConfig, normalizeFolder, readConfig } from "./config.ts";
import { isGitConflict } from "./next-steps.ts";
import type { ProjectConfig } from "./protocol.ts";
import { createFolder } from "./test-utils/project.ts";

const config: ProjectConfig = {
  format: 1,
  version: "2026-12-15",
  css: "src/index.css",
  folders: {
    examples: "src/components",
    components: "src/components/ui",
    styles: "src/components/styles",
  },
  endings: "keep",
  useClient: false,
  components: ["button", "input"],
};

const text = `{
  "format": 1,
  "version": "2026-12-15",
  "css": "src/index.css",
  "folders": {
    "examples": "src/components",
    "components": "src/components/ui",
    "styles": "src/components/styles"
  },
  "endings": "keep",
  "useClient": false,
  "components": [
    "button",
    "input"
  ]
}
`;

test("writes and reads ariakit.json", () => {
  using folder = createFolder();
  const components = [...config.components].reverse();
  expect(formatConfig({ ...config, components, whole: {} })).toBe(text);
  folder.write("ariakit.json", text);
  expect(readConfig(folder.path)).toEqual({ ok: true, value: config });
});

test("writes and reads the style recipes that stay whole", () => {
  using folder = createFolder();
  const whole = {
    "styles/input.ts#input": ["styles/control.ts#control"],
    "styles/button.ts#button": [
      "styles/frame.ts#frame",
      "styles/control.ts#control",
    ],
  };
  const wholeText = text.replace(
    /\n}\n$/,
    `,
  "whole": {
    "styles/button.ts#button": [
      "styles/control.ts#control",
      "styles/frame.ts#frame"
    ],
    "styles/input.ts#input": [
      "styles/control.ts#control"
    ]
  }
}
`,
  );
  expect(formatConfig({ ...config, whole })).toBe(wholeText);
  folder.write("ariakit.json", wholeText);
  expect(readConfig(folder.path)).toEqual({
    ok: true,
    value: {
      ...config,
      whole: {
        ...whole,
        "styles/button.ts#button": [
          "styles/control.ts#control",
          "styles/frame.ts#frame",
        ],
      },
    },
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
  ["an unknown folder", '    "styles"', '    "pages": "a",\n    "styles"', 8],
  ["a missing field", '  "css": "src/index.css",\n', "", 1],
  ["a wrong type", '"useClient": false', '"useClient": "no"', 11],
  ["a stylesheet that is no CSS", '"src/index.css"', '"src/index.tsx"', 4],
  ["a folder outside", '"src/components/styles"', '"../styles"', 8],
  ["an absolute folder", '"src/components/styles"', '"/styles"', 8],
  ["a folder with \\", '"src/components/styles"', '"src\\\\styles"', 8],
  ["a strange component", '"input"', '"../input"', 14],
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
      'ariakit.json has a Git conflict in line 3. Keep the "components" and the "whole" of both sides. If the "version" is different too, keep the older one, and then run update.',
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
