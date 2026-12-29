// Reads the code of a project, to find the imports of our files in it.
import { existsSync } from "node:fs";
import { join, posix } from "node:path";
import { getSourceFolders, readFolder, readTextFile } from "./files.ts";

/** Folders with code of the project that `getSourceFolders` leaves out. */
const settingsFolders = [".storybook"];

const codePattern = /\.(?:[cm]?[jt]sx?|astro|css|html|mdx?|svelte|vue)$/;

/** Reads all code of a project, but not the one of its packages. */
export function readCode(project: string) {
  const texts = new Map<string, string>();
  const visit = (folder: string) => {
    const path = join(project, folder);
    for (const { name } of readFolder(path)) {
      if (!codePattern.test(name)) continue;
      const file = posix.join(folder, name);
      const text = readTextFile(join(project, file));
      if (text == null) continue;
      texts.set(file, text);
    }
    const settings = settingsFolders.filter((name) =>
      existsSync(join(path, name)),
    );
    for (const name of [...getSourceFolders(path), ...settings]) {
      // Another package of a monorepo is another project.
      if (existsSync(join(path, name, "package.json"))) continue;
      visit(posix.join(folder, name));
    }
  };
  visit("");
  return texts;
}
