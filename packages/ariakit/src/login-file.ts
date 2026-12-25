import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { getOrigin } from "./api.ts";
import type { LoginFile } from "./protocol.ts";
import { loginFileSchema } from "./protocol.ts";

export type Login = LoginFile["logins"][string];

function getConfigPath() {
  const { APPDATA, XDG_CONFIG_HOME } = process.env;
  // The standard says to ignore a relative path.
  if (XDG_CONFIG_HOME && isAbsolute(XDG_CONFIG_HOME)) return XDG_CONFIG_HOME;
  if (process.platform !== "win32") return join(homedir(), ".config");
  return APPDATA || join(homedir(), "AppData", "Roaming");
}

export function getLoginPath() {
  return join(getConfigPath(), "ariakit", "login.json");
}

/** Both addresses of the site have the same accounts, so they share a login. */
function getLoginKey() {
  const origin = getOrigin();
  if (origin === "https://next.ariakit.com") return "https://ariakit.com";
  return origin;
}

function readLoginFile(): LoginFile {
  try {
    const text = readFileSync(getLoginPath(), "utf8");
    return loginFileSchema.parse(JSON.parse(text));
  } catch {
    // Without a file, or with a broken one, the person signs in again.
    return { format: 1, logins: {} };
  }
}

/** The login for the address of the server. */
export function readLogin(): Login {
  const { logins } = readLoginFile();
  const key = getLoginKey();
  return (Object.hasOwn(logins, key) && logins[key]) || {};
}

/** Makes the folder of the login file, which only the person can open. */
export function createLoginFolder() {
  mkdirSync(dirname(getLoginPath()), { recursive: true, mode: 0o700 });
}

/**
 * Saves the login for the address of the server. Another process never sees a
 * half file, because the new one replaces it in one step.
 */
export function writeLogin(login: Login) {
  const file = readLoginFile();
  const logins = { ...file.logins, [getLoginKey()]: login };
  const path = getLoginPath();
  const newPath = `${path}.${randomUUID()}`;
  createLoginFolder();
  try {
    const text = `${JSON.stringify({ ...file, logins }, null, 2)}\n`;
    writeFileSync(newPath, text, { flag: "wx", mode: 0o600 });
    renameSync(newPath, path);
  } finally {
    rmSync(newPath, { force: true });
  }
}
