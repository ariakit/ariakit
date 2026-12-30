// Keeps the models of our components on the computer, so that a program loads
// each one only once. The name of a file is the hash of its text, which the
// server sends with each answer, so an old or a broken file never counts.
//
// Nothing here fails. Without the file, the program loads the model again.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { readFolder, removeFile, replaceFile } from "./files.ts";

/** A model has about 3 MB, and most projects need only the newest one. */
const MAX_FILES = 10;

function getCachePath() {
  const { LOCALAPPDATA, XDG_CACHE_HOME } = process.env;
  // The standard says to ignore a relative path.
  if (XDG_CACHE_HOME && isAbsolute(XDG_CACHE_HOME)) return XDG_CACHE_HOME;
  if (process.platform !== "win32") return join(homedir(), ".cache");
  return LOCALAPPDATA || join(homedir(), "AppData", "Local");
}

function getModelsPath() {
  return join(getCachePath(), "ariakit", "models");
}

export function getModelHash(text: string) {
  return createHash("sha256").update(text).digest("hex");
}

/** Returns null when there is no text with this hash. */
export function readSavedModel(hash: string) {
  try {
    const text = readFileSync(join(getModelsPath(), `${hash}.json`), "utf8");
    return getModelHash(text) === hash ? text : null;
  } catch {
    return null;
  }
}

/** Removes all files but the newest ones. */
function removeOldModels(folder: string) {
  const files = readFolder(folder)
    .map(({ name }) => join(folder, name))
    .map((path) => ({ path, time: statSync(path).mtimeMs }))
    .sort((a, b) => b.time - a.time);
  for (const { path } of files.slice(MAX_FILES)) {
    removeFile(path);
  }
}

export function saveModel(hash: string, text: string) {
  try {
    const folder = getModelsPath();
    mkdirSync(folder, { recursive: true, mode: 0o700 });
    // A model can have code with the license of Ariakit Plus.
    replaceFile(join(folder, `${hash}.json`), text, 0o600);
    removeOldModels(folder);
  } catch {
    // Such as no home folder, one that nobody can write to, or a full disk.
  }
}
