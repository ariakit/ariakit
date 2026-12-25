import { expect, test } from "vitest";
import { addStylesheetImport, getStylesheet } from "./stylesheet.ts";
import { createProject } from "./test-utils/project.ts";

const path = "src/index.css";
const target = "src/components/ui/index.css";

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
  expect(addStylesheetImport({ css, path, target })).toBe(expected);
});

test.each([
  '@import "./components/ui/index.css";',
  "@import url(components/ui/index.css) layer(ui);",
  "@import '../src/components/ui/index.css';",
])("keeps a stylesheet with %s", (line) => {
  const css = `@import "tailwindcss";\n@import "./a.css";\n${line}\n`;
  expect(addStylesheetImport({ css, path, target })).toBe(css);
});

test("the import goes before the other ones of the project", () => {
  const css = '@import "tailwindcss";\n@import "./theme.css";\n';
  expect(addStylesheetImport({ css, path, target })).toBe(
    '@import "tailwindcss";\n@import "./components/ui/index.css";\n@import "./theme.css";\n',
  );
});

test.each([
  ["src/app/globals.css", "../components/ui/index.css"],
  ["src/components/ui/app.css", "./index.css"],
  ["app.css", "./src/components/ui/index.css"],
])("the import in %s starts at its folder", (path, expected) => {
  const css = '@import "tailwindcss";';
  expect(addStylesheetImport({ css, path, target })).toBe(
    `${css}\n@import "${expected}";`,
  );
});

test.each(["src/app/(site)/ui", "src/my ui", "src/it's/ui"])(
  "finds its own import for the folder %s",
  (folder) => {
    const target = `${folder}/index.css`;
    const css = '@import "tailwindcss";\n';
    const result = addStylesheetImport({ css, path, target });
    expect(result).toContain("ui/index.css");
    expect(addStylesheetImport({ css: result, path, target })).toBe(result);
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
  ["after the mark for the byte order", "\uFEFFa {}", `\uFEFF${line}\na {}`],
])("without Tailwind CSS, the import goes %s", (_name, css, expected) => {
  const result = addStylesheetImport({ css, path, target });
  expect(result).toBe(expected);
  expect(addStylesheetImport({ css: result, path, target })).toBe(result);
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
