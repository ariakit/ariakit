import { randomUUID } from "node:crypto";
import { mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { getAccountOrigin } from "./api.ts";
import { readTextFile } from "./files.ts";
import { acquireLock } from "./lock.ts";
import type { LoginFile } from "./protocol.ts";
import { loginFileSchema } from "./protocol.ts";

/** For each request about the login. Their answers are small. */
export const LOGIN_REQUEST_TIMEOUT = 10_000;

/** The process that has the lock sends at most three requests in a row. */
const LOCK_TIMEOUT = 3.5 * LOGIN_REQUEST_TIMEOUT;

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

function readLoginFile(): LoginFile {
  // An error here says that there is a login, but that nobody can read it.
  const text = readTextFile(getLoginPath());
  try {
    if (text) return loginFileSchema.parse(JSON.parse(text));
  } catch {
    // With a broken file, the person signs in again.
  }
  return { format: 1, logins: {} };
}

/** The login for the address of the server. */
export function readLogin(): Login {
  const { logins } = readLoginFile();
  const key = getAccountOrigin();
  return (Object.hasOwn(logins, key) && logins[key]) || {};
}

/** Makes the folder of the login file, which only the person can open. */
function createLoginFolder() {
  mkdirSync(dirname(getLoginPath()), { recursive: true, mode: 0o700 });
}

/**
 * Lets only one process at a time change the login. Returns null when the
 * others take too long. Then it is better to go on without the lock. When the
 * signal aborts, the promise rejects with its reason.
 */
export function lockLogin(signal?: AbortSignal) {
  createLoginFolder();
  const path = `${getLoginPath()}.lock`;
  return acquireLock(path, { timeout: LOCK_TIMEOUT, signal });
}

/**
 * Another process never sees a half file, because the new one replaces it in
 * one step.
 */
function writeLoginFile(file: LoginFile) {
  const path = getLoginPath();
  const newPath = `${path}.${randomUUID()}`;
  createLoginFolder();
  try {
    const text = `${JSON.stringify(file, null, 2)}\n`;
    writeFileSync(newPath, text, { flag: "wx", mode: 0o600 });
    renameSync(newPath, path);
  } finally {
    rmSync(newPath, { force: true });
  }
}

/** Saves the login for the address of the server. */
export function writeLogin(login: Login) {
  const file = readLoginFile();
  const logins = { ...file.logins, [getAccountOrigin()]: login };
  writeLoginFile({ ...file, logins });
}

/** Removes the login for the address of the server, and keeps the others. */
export function removeLogin() {
  const file = readLoginFile();
  const { [getAccountOrigin()]: _login, ...logins } = file.logins;
  if (Object.keys(logins).length) {
    writeLoginFile({ ...file, logins });
  } else {
    rmSync(getLoginPath(), { force: true });
  }
}
