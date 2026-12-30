import type { Page } from "@playwright/test";
import type { SessionAnswer } from "../../src/protocol.ts";
import type { Machine } from "./machine.ts";
import { allowCode, signUp } from "./person.ts";
import { getSignIn, runWhenAllowed } from "./results.ts";

interface SignInParams {
  page: Page;
  machine: Machine;
  path: string;
  /** Whether the person has a login in this browser already. */
  hasAccount?: boolean;
}

/** Signs in a machine with the command `login`, with a new account or not. */
export async function signIn({
  page,
  machine,
  path,
  hasAccount = false,
}: SignInParams) {
  const login = () => machine.runJson<SessionAnswer>(path, "login");
  const { url, userCode } = getSignIn(await login());
  if (hasAccount) {
    await page.goto(url);
  } else {
    await signUp(page, url);
  }
  await allowCode(page, userCode);
  return runWhenAllowed(login);
}
