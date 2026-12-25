import { join } from "node:path";
import { CLIENT_HEADER } from "../src/protocol.ts";
import { getContext } from "./utils/context.ts";
import { readFile } from "./utils/files.ts";
import { expect, test, waitForAreas } from "./utils/fixtures.ts";
import { createMachine } from "./utils/machine.ts";
import { ageLogin, signCookie, signOutOneMachine } from "./utils/person.ts";
import { getSignIn, getValue } from "./utils/results.ts";
import { signIn } from "./utils/sign-in.ts";
import { saveVersions } from "./utils/versions.ts";

const cookieName = "better-auth.session_token";

// What the website answers only to a person with a login.
const websitePaths = [
  "/api/auth/get-session",
  "/api/auth/list-sessions",
  "/api/plus/account",
  "/api/plus/team",
];

async function askWebsite(headers: Record<string, string>) {
  const { url } = getContext();
  const answers = websitePaths.map(async (path) => {
    const response = await fetch(url + path, { headers });
    // An empty cookie is fine. It deletes a login that is not valid.
    const cookies = response.headers.getSetCookie();
    expect(cookies.join()).not.toMatch(/better-auth\.session_token=[^;]/);
    return [path, response.status, await response.text()];
  });
  return Promise.all(answers);
}

/** Checks that a token opens no page, in each form that it can have. */
async function checkWebsiteRefuses(token: string) {
  const answersForNobody = await askWebsite({});
  const forms: Record<string, string>[] = [
    { authorization: `Bearer ${token}` },
    { authorization: `Bearer ${signCookie(token)}` },
    { cookie: `${cookieName}=${token}` },
    { cookie: `${cookieName}=${signCookie(token)}` },
  ];
  for (const headers of forms) {
    expect(await askWebsite(headers)).toEqual(answersForNobody);
  }
}

function getToken({ token }: { token?: string }) {
  if (!token) throw new Error("The machine has no login");
  return token;
}

test("a machine that is signed out must sign in again", async ({
  page,
  folder,
  machine,
}) => {
  waitForAreas("CLI", "Server");
  await saveVersions("second");
  const otherMachine = createMachine(join(folder, "other config"));
  await signIn({ page, machine, path: folder });
  await signIn({ page, machine: otherMachine, path: folder, hasAccount: true });
  const token = getToken(machine.readLogin());
  await checkWebsiteRefuses(token);

  // After a day, the library renews a login and sends it as a cookie.
  ageLogin(token, 2);
  await checkWebsiteRefuses(token);
  ageLogin(token, 2);
  const { url } = getContext();
  const response = await fetch(`${url}/api/cli/v1/session`, {
    headers: { authorization: `Bearer ${token}`, [CLIENT_HEADER]: "cli" },
  });
  expect(response.status).toBe(200);
  expect(response.headers.getSetCookie()).toEqual([]);
  machine.checkOutput(await response.text());
  await checkWebsiteRefuses(token);

  await signOutOneMachine(page, 2);
  const results = await Promise.all(
    [machine, otherMachine].map((machine) => machine.runJson(folder, "list")),
  );
  const [refused, accepted] = results.sort((a, b) => b.exitCode - a.exitCode);
  if (!refused || !accepted) throw new Error("Expected two results");
  getSignIn(refused);
  getValue(accepted);

  const log = readFile(getContext().path, "server.log");
  machine.checkOutput(log);
  otherMachine.checkOutput(log);
});
