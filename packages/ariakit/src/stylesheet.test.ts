import { expect, test } from "vitest";
import { addStylesheetImport } from "./stylesheet.ts";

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
    expect(addStylesheetImport({ css: result ?? "", path, target })).toBe(
      result,
    );
  },
);

test("a stylesheet without Tailwind CSS gets no import", () => {
  expect(addStylesheetImport({ css: "a {}", path, target })).toBeNull();
});
