// These tests need no part that is missing. A test that waits for an area fails
// also when the setup or the server is broken, and only these ones show it.
import { getContext } from "./utils/context.ts";
import { expect, test } from "./utils/fixtures.ts";
import { signCookie, signUp } from "./utils/person.ts";
import { readVersion } from "./utils/versions.ts";

test("the packed command starts", async ({ folder, machine }) => {
  const { exitCode, stdout } = await machine.run(folder, "--help");
  expect(exitCode).toBe(0);
  expect(stdout).toContain("Usage: ariakit");
});

test("the two versions have different files", () => {
  const first = readVersion("first");
  const second = readVersion("second");
  expect(first.manifest.items).toHaveProperty(["ui/dialog"]);
  expect(second.manifest.items).toHaveProperty(["ui/dialog"]);
  expect(second.model).not.toEqual(first.model);
});

test("a person signs up", async ({ page }) => {
  await signUp(page, `${getContext().url}/sign-in/`);
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();

  // The end of a login is only tested when the server takes our own cookies.
  const cookies = await page.context().cookies();
  const cookie = cookies.find(
    ({ name }) => name === "better-auth.session_token",
  );
  const [token = ""] = decodeURIComponent(cookie?.value ?? "").split(".");
  const response = await fetch(`${getContext().url}/api/auth/get-session`, {
    headers: { cookie: `better-auth.session_token=${signCookie(token)}` },
  });
  expect(await response.json()).toHaveProperty("user.emailVerified", true);
});
