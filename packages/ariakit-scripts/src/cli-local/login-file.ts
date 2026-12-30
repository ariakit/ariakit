// In place of packages/ariakit/src/login-file.ts. The local version needs no
// login, and it must never touch the one of the real site on this computer.
import type { Login } from "../../../ariakit/src/login-file.ts";

export const LOGIN_REQUEST_TIMEOUT = 10_000;

export function getLoginPath() {
  return "";
}

export function readLogin(): Login {
  return { token: "local" };
}

export async function lockLogin() {
  return null;
}

export function writeLogin() {}

export function removeLogin() {}
