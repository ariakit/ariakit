import { expect, test } from "vitest";
import type { ProjectConfig } from "./protocol.ts";
import { fileIdSchema, projectConfigSchema } from "./protocol.ts";

test.each([
  "components/button.tsx",
  "components/button.styles.ts",
  "utils/highlight.server.ts",
  "examples/dialog/side-sheet.tsx",
  "examples/tabs/nextjs/@modal/(.)new/[id]/page.tsx",
  "examples/tabs/nextjs/[[...slug]]/page.tsx",
])("%s is the name of a file", (id) => {
  expect(fileIdSchema.safeParse(id).success).toBe(true);
});

// The program writes files with these names, and they come from the network.
test.each([
  "components",
  "components/",
  "other/button.tsx",
  "/components/button.tsx",
  "components//button.tsx",
  "components/../button.tsx",
  "components/a/../../button.tsx",
  "components/..",
  "components/.env",
  "components/..\\button.tsx",
  "components\\button.tsx",
  "components/button.tsx:stream",
  "components/button.tsx.",
  "components/button.tsx ",
  "components/button.tsx\n",
  "components/button.tsx\0",
  "components/button/index.tsx",
  "utils/hooks/use-description.ts",
])("%j is not the name of a file", (id) => {
  expect(fileIdSchema.safeParse(id).success).toBe(false);
});

const config: ProjectConfig = {
  format: 1,
  version: "2026-12-01",
  css: "src/index.css",
  earlier: [],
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

test.each([
  undefined,
  { components: "@/components/ui" },
  { components: "~/ui", utils: "@acme/ui/lib" },
])("reads ariakit.json with the import paths %j", (imports) => {
  const value = imports ? { ...config, imports } : config;
  expect(projectConfigSchema.parse(value)).toEqual(value);
});

test.each([
  { components: '@/ui"kit' },
  { components: "./ui" },
  { components: "../ui" },
  { components: "/src/ui" },
  { components: "@/ui/*" },
  { components: "@/my ui" },
  { components: "" },
  { examples: "@/examples" },
  { styles: "@/styles" },
])("refuses the import paths %j", (imports) => {
  const value = { ...config, imports };
  expect(projectConfigSchema.safeParse(value).success).toBe(false);
});

test.each([
  ["an unknown key", { ...config, file: [] }],
  [
    "an unknown folder",
    { ...config, folders: { ...config.folders, lib: "src/lib" } },
  ],
  ["an example", { ...config, files: ["examples/dialog.tsx"] }],
  ["a path as the name of a file", { ...config, files: ["../button.tsx"] }],
  ["another format", { ...config, format: 2 }],
])("refuses ariakit.json with %s", (_name, value) => {
  expect(projectConfigSchema.safeParse(value).success).toBe(false);
});

test.each([
  "../ui",
  'src/ui"kit',
  "src/ui'kit",
  "src/../../ui",
  "src/..",
  "..",
  "/src/ui",
  "C:/src/ui",
  "src\\ui",
  "..\\ui",
])("refuses the folder %j", (components) => {
  const folders = { ...config.folders, components };
  const value = { ...config, folders };
  expect(projectConfigSchema.safeParse(value).success).toBe(false);
  const css = `${components}/index.css`;
  expect(projectConfigSchema.safeParse({ ...config, css }).success).toBe(false);
});
