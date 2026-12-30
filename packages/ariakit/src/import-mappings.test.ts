import { expect, test } from "vitest";
import { readImportMappings } from "./import-mappings.ts";
import { createFolder, createProject } from "./test-utils/project.ts";

function readMappings(files: Record<string, unknown>) {
  using folder = createFolder();
  for (const [path, value] of Object.entries(files)) {
    folder.write(path, JSON.stringify(value));
  }
  return readImportMappings(folder.path);
}

test("reads the imports of package.json", () => {
  const imports = {
    "#button": "./src/button.ts",
    "#ui/*": { development: "./src/ui/*.tsx", default: ["./dist/ui/*.js"] },
    "#kit": "@acme/kit",
    "#card": { node: null, default: ["@acme/kit/card", "./src/card.tsx"] },
    "#none": null,
  };
  expect(readMappings({ "package.json": { imports } })).toEqual([
    { name: "#button", targets: ["src/button.ts"] },
    { name: "#ui/*", targets: ["src/ui/*.tsx", "dist/ui/*.js"] },
    { name: "#kit", targets: [null] },
    { name: "#card", targets: [null, "src/card.tsx"] },
    { name: "#none", targets: [] },
  ]);
  expect(readMappings({ "package.json": { imports: "./src" } })).toEqual([]);
  expect(readMappings({})).toEqual([]);
});

test("reads the paths of tsconfig.json", () => {
  const paths = { "@/*": ["./src/*"], "@kit/*": ["../kit/*", "./kit/*"] };
  const src = { name: "@/*", targets: ["src/*"] };
  const kit = { name: "@kit/*", targets: [null, "kit/*"] };
  const read = (configs: Record<string, unknown>) =>
    readMappings({ "package.json": {}, ...configs });

  expect(read({ "tsconfig.json": { compilerOptions: { paths } } })).toEqual([
    src,
    kit,
  ]);
  // As in a new Vite project.
  expect(
    read({
      "tsconfig.json": { files: [], references: [{ path: "./app.json" }] },
      "app.json": { compilerOptions: { paths } },
    }),
  ).toEqual([src, kit]);
  // A path starts at the file that has it, or at the `baseUrl`.
  expect(
    read({
      "tsconfig.json": { extends: "./config/base.json" },
      "config/base.json": {
        compilerOptions: { paths: { "@/*": ["../src/*"] } },
      },
    }),
  ).toEqual([src]);
  expect(
    read({
      "tsconfig.json": {
        extends: "./config/base.json",
        compilerOptions: { baseUrl: "./src" },
      },
      "config/base.json": { compilerOptions: { paths: { "@/*": ["./*"] } } },
    }),
  ).toEqual([src]);
  expect(
    read({
      "tsconfig.json": { extends: "./config/base.json" },
      "config/base.json": {
        compilerOptions: { paths: { "@/*": ["${configDir}/src/*"] } },
      },
    }),
  ).toEqual([src]);
  // Wrong settings do not stop a command.
  const wrong = { compilerOptions: { paths: { "@/*": "./src/*" } } };
  expect(read({ "tsconfig.json": wrong })).toEqual([]);
});

test("reads the alias of a new Next.js project", () => {
  using project = createProject("next-src");
  expect(readImportMappings(project.path)).toEqual([
    { name: "@/*", targets: ["src/*"] },
  ]);
});
