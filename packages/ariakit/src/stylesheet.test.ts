import { expect, test } from "vitest";
import { getStylesheet, placeStylesheet } from "./stylesheet.ts";
import { createProject } from "./test-utils/project.ts";

const path = "src/index.css";
const target = "src/components/ui/index.css";

function addImport(css: string, { from = path, to = target } = {}) {
  return placeStylesheet({ css, path: from, styles: [to] });
}

test.each([
  [
    "a line of its own",
    '@import "tailwindcss";\n\na {}\n',
    '@import "tailwindcss";\n@import "./components/ui/index.css";\n\na {}\n',
  ],
  [
    "an import without a semicolon",
    '@import "tailwindcss"',
    '@import "tailwindcss";\n@import "./components/ui/index.css";',
  ],
  [
    "line ends of Windows",
    '@import "tailwindcss";\r\na {}\r\n',
    '@import "tailwindcss";\r\n@import "./components/ui/index.css";\r\na {}\r\n',
  ],
  [
    "a comment behind it",
    '@import "tailwindcss"; /* Base. */\n',
    '@import "tailwindcss";\n@import "./components/ui/index.css"; /* Base. */\n',
  ],
  [
    "the same import in a comment",
    '@import "tailwindcss";\n/* @import "./components/ui/index.css"; */\n',
    '@import "tailwindcss";\n@import "./components/ui/index.css";\n/* @import "./components/ui/index.css"; */\n',
  ],
])("adds the import to a stylesheet with %s", (_name, css, expected) => {
  expect(addImport(css)).toBe(expected);
});

test.each([
  '@import "./components/ui/index.css";',
  "@import url(components/ui/index.css) layer(ui);",
  "@import '../src/components/ui/index.css';",
])("keeps a stylesheet with %s", (line) => {
  const css = `@import "tailwindcss";\n@import "./a.css";\n${line}\n`;
  expect(addImport(css)).toBe(css);
});

test("the import goes before the other ones of the project", () => {
  const css = '@import "tailwindcss";\n@import "./theme.css";\n';
  expect(addImport(css)).toBe(
    '@import "tailwindcss";\n@import "./components/ui/index.css";\n@import "./theme.css";\n',
  );
});

test.each([
  ["src/app/globals.css", "../components/ui/index.css"],
  ["src/components/ui/app.css", "./index.css"],
  ["app.css", "./src/components/ui/index.css"],
])("the import in %s starts at its folder", (from, expected) => {
  const css = '@import "tailwindcss";';
  expect(addImport(css, { from })).toBe(`${css}\n@import "${expected}";`);
});

test.each(["src/app/(site)/ui", "src/my ui", "src/it's/ui"])(
  "finds its own import for the folder %s",
  (folder) => {
    const to = `${folder}/index.css`;
    const result = addImport('@import "tailwindcss";\n', { to });
    expect(result).toContain("ui/index.css");
    expect(addImport(result, { to })).toBe(result);
  },
);

const line = '@import "./components/ui/index.css";';

// Another file brings Tailwind CSS, such as one of a shared package.
test.each([
  [
    "after its last import",
    '@import "@acme/ui/globals.css";\n@import url("a;b.css") screen;\n\na {}\n',
    `@import "@acme/ui/globals.css";\n@import url("a;b.css") screen;\n${line}\n\na {}\n`,
  ],
  [
    "after an address with a semicolon",
    '@import "@acme/ui/globals.css";\n@import url(https://fonts.example.com/css2?family=Inter:wght@400;700&display=swap);\na {}\n',
    `@import "@acme/ui/globals.css";\n@import url(https://fonts.example.com/css2?family=Inter:wght@400;700&display=swap);\n${line}\na {}\n`,
  ],
  [
    "not into a string",
    'a::after { content: "@import x;"; }\n',
    `${line}\na::after { content: "@import x;"; }\n`,
  ],
  [
    "after an import without a semicolon",
    '@import "@acme/ui/globals.css"',
    `@import "@acme/ui/globals.css";\n${line}`,
  ],
  [
    "after an import without a space",
    "@import\"@acme/ui/globals.css\";@import'./a.css';a {}\n",
    `@import"@acme/ui/globals.css";@import'./a.css';\n${line}a {}\n`,
  ],
  [
    "not after an import in a comment",
    '@import "./a.css";\n/* @import "./b.css"; */\n',
    `@import "./a.css";\n${line}\n/* @import "./b.css"; */\n`,
  ],
  [
    "after the theme of Tailwind CSS",
    '@import "tailwindcss/theme.css" layer(theme);\r\n',
    `@import "tailwindcss/theme.css" layer(theme);\r\n${line}\r\n`,
  ],
  ["before its first rule", "a {}\n", `${line}\na {}\n`],
  ["in an empty file", "", `${line}\n`],
  [
    "after what must come first",
    '\uFEFF@charset "utf-8";\n@layer base, components;\na {}\n',
    `\uFEFF@charset "utf-8";\n@layer base, components;\n${line}\na {}\n`,
  ],
  [
    "after a list of layers below a comment",
    "/* Mine. */\n@layer base, components;\n@layer base {}\n",
    `/* Mine. */\n@layer base, components;\n${line}\n@layer base {}\n`,
  ],
  ["after the mark for the byte order", "\uFEFFa {}", `\uFEFF${line}\na {}`],
])("without Tailwind CSS, the import goes %s", (_name, css, expected) => {
  const result = addImport(css);
  expect(result).toBe(expected);
  expect(addImport(result)).toBe(result);
});

test.each([
  ["a line that only Tailwind CSS can read", "a {\n  // color: red;\n}\n"],
  ["a rule without its end", "@layer base {\n  a {\n    color: red;\n"],
  ["one bracket too much", "a {\n}\n}\n"],
  ["a string without its end", 'a {\n  content: "/*;\n}\n'],
  ["a comment without its end", "/* a {\n}\n"],
  ["the start of a comment in an address", "a { b: url(/c/*.png); }\n"],
])("finds the imports above %s", (_name, rest) => {
  const own = '@import "./a.css";\n';
  const css = `@import "tailwindcss";\n${own}\n${rest}`;
  const result = addImport(css);
  expect(result).toBe(`@import "tailwindcss";\n${line}\n${own}\n${rest}`);
  expect(addImport(result)).toBe(result);
  // Also without any import, and with the path in a comment.
  expect(addImport(`${rest}/* ${line} */`)).toBe(
    `${line}\n${rest}/* ${line} */`,
  );
});

test("only a person gets the other stylesheets for a wrong path", () => {
  using folder = createProject("vite");
  const missing = "src/none.css";
  expect(getStylesheet(folder.path, missing, "cli")).toMatchObject({
    data: { found: ["src/index.css"] },
  });
  expect(getStylesheet(folder.path, missing, "mcp")).toMatchObject({
    data: { found: [] },
  });
});

const styles = ["ui", "control", "button"].map(
  (name) => `src/components/ui/${name}.css`,
);

function getImport(name: string) {
  return `@import "./components/ui/${name}.css";`;
}

test("puts all imports and the theme before the rules of the person", () => {
  const css = '@import "tailwindcss";\r\n\r\na {}\r\n';
  const globals = "@theme {\n  --color-brand: red;\n}";
  const result = placeStylesheet({ css, path, styles, globals });
  expect(result).toBe(
    [
      '@import "tailwindcss";',
      ...["ui", "control", "button"].map(getImport),
      "",
      "@theme {",
      "  --color-brand: red;",
      "}",
      "",
      "a {}",
      "",
    ].join("\r\n"),
  );
  expect(placeStylesheet({ css: result, path, styles })).toBe(result);
});

test("the theme gets the line ends of the stylesheet", () => {
  const css = '@import "tailwindcss";\r\n';
  const globals = "@theme {\n  --color-brand: red;\n}";
  const params = { css, path, styles };
  const result = placeStylesheet({ ...params, globals });
  // A formatter can write them already.
  const formatted = globals.replaceAll("\n", "\r\n");
  expect(placeStylesheet({ ...params, globals: formatted })).toBe(result);
  expect(result).not.toMatch(/\r\r|[^\r]\n/);
});

test("the theme comes after a last import without a semicolon", () => {
  const css = '@import "tailwindcss";\n@import "./theme.css"\n';
  const globals = "@theme {\n  --color-brand: red;\n}";
  expect(placeStylesheet({ css, path, styles: [target], globals })).toBe(
    `@import "tailwindcss";
@import "./components/ui/index.css";
@import "./theme.css";

${globals}
`,
  );
});

test("puts a new import between ours, and removes one that is gone", () => {
  const css = `@import "tailwindcss";
${getImport("ui")}
${getImport("old")}
@import "./mine.css";
${getImport("button")}

a {}
`;
  const removed = ["src/components/ui/old.css"];
  expect(placeStylesheet({ css, path, styles, removed })).toBe(
    `@import "tailwindcss";
${getImport("ui")}
${getImport("control")}
@import "./mine.css";
${getImport("button")}

a {}
`,
  );
});

test("sorts our imports, and leaves the lines of the person", () => {
  const css = `@import "tailwindcss";
@import url(components/ui/button.css) layer(ui);
@import "./mine.css";
${getImport("ui")}

a {}
`;
  const result = placeStylesheet({ css, path, styles });
  expect(result).toBe(
    `@import "tailwindcss";
${getImport("ui")}
${getImport("control")}
@import "./mine.css";
@import url(components/ui/button.css) layer(ui);

a {}
`,
  );
  expect(placeStylesheet({ css: result, path, styles })).toBe(result);
});

test("sorts a last import without a semicolon", () => {
  const names = ["button", "control", "ui"];
  const css = names.map(getImport).join("\n");
  for (const end of ["", "\n"]) {
    const text = css.slice(0, -1) + end;
    expect(placeStylesheet({ css: text, path, styles })).toBe(
      names.toReversed().map(getImport).join("\n") + end,
    );
  }
});

test("our imports have the quotes of the stylesheet", () => {
  const css = "@import 'tailwindcss';\n";
  const [ui = ""] = styles;
  expect(placeStylesheet({ css, path, styles: [ui] })).toBe(
    "@import 'tailwindcss';\n@import './components/ui/ui.css';\n",
  );
});

test("an import of ours in a comment does not count", () => {
  const css = `@import "tailwindcss";\n/* ${getImport("ui")} */\n`;
  const [ui = ""] = styles;
  expect(placeStylesheet({ css, path, styles: [ui] })).toBe(
    `@import "tailwindcss";\n${getImport("ui")}\n/* ${getImport("ui")} */\n`,
  );
});
