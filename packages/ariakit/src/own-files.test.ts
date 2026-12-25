import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { findFilesInWay, readOwnFiles } from "./own-files.ts";
import { createFolder } from "./test-utils/project.ts";

const text = "export {};\n";

function findInWay(folder: { path: string }, path = "src/ui/button.tsx") {
  return findFilesInWay(folder.path, [{ path, text }]);
}

test("reads the files that are at their place", () => {
  using folder = createFolder();
  folder.write("src/ui/button.tsx", text);
  const folders = {
    examples: "src",
    components: "src/ui",
    styles: "src/ui",
    utils: "src/ui/utils",
  };
  const result = readOwnFiles(
    folder.path,
    { folders, files: ["components/button.tsx", "components/dialog.tsx"] },
    { items: {} },
  );
  expect(result).toEqual({ "components/button.tsx": text });
});

test("a new file is in no way", () => {
  using folder = createFolder();
  expect(findInWay(folder)).toEqual([]);
  folder.write("src/ui/button-group.tsx", "");
  expect(findInWay(folder)).toEqual([]);
});

test("a file with another text is in the way", () => {
  using folder = createFolder();
  folder.write("src/ui/button.tsx", text);
  expect(findInWay(folder)).toEqual([]);
  folder.write("src/ui/button.tsx", "// Mine");
  expect(findInWay(folder)).toEqual(["src/ui/button.tsx"]);
});

test("a folder with the name of the file is in the way", () => {
  using folder = createFolder();
  mkdirSync(join(folder.path, "src/ui/button.tsx"), { recursive: true });
  expect(findInWay(folder)).toEqual(["src/ui/button.tsx"]);
});

test.each(["button.js", "Button.jsx", "button/index.ts"])(
  "a file that our import could mean is in the way (%s)",
  (name) => {
    using folder = createFolder();
    folder.write(`src/ui/${name}`, "");
    const [first = ""] = name.split("/");
    expect(findInWay(folder)).toEqual([`src/ui/${first}`]);
  },
);
