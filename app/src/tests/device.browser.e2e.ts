/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { Page } from "@playwright/test";
import { test } from "#app/test-utils/fixtures.ts";
import {
  addPendingCheckout,
  addPurchase,
  createVisitor,
  expect,
  signIn,
  signUpTwo,
} from "./account.e2e-helper.ts";
import { getToken, startCliSignIn } from "./cli.e2e-helper.ts";

function getButtons(page: Page) {
  return {
    allow: page.getByRole("button", { name: "Allow", exact: true }),
    refuse: page.getByRole("button", { name: "Do not allow" }),
  };
}

function getHeading(page: Page, name: string | RegExp) {
  return page.getByRole("heading", { name });
}

/** The code of a program, as a screen reader spells it. */
function getCodeText(page: Page, code: string) {
  return page.getByText(code.split("").join(" "), { exact: true });
}

const warning = "Only allow it if you started it yourself just now.";
const allowed = "Go back to your terminal or agent";
const refused = "You did not allow it";

test("a person without an account allows a program", async ({
  page,
  request,
}) => {
  // The sign-in takes long on CI.
  test.slow();
  const email = await createVisitor(page);
  const code = await startCliSignIn(request);
  await page.goto(code.verification_uri_complete);
  await expect(page).toHaveURL(`/device/sign-in/?user_code=${code.user_code}`);
  await signIn(page, email);

  await expect(page).toHaveURL(code.verification_uri_complete);
  await expect(getHeading(page, "Allow the Ariakit CLI?")).toBeVisible();
  await expect(getCodeText(page, code.user_code)).toBeVisible();
  await expect(page.getByText("Linux, Brazil")).toBeVisible();
  await expect(page.getByText(`It gets access as ${email}.`)).toBeVisible();
  await expect(page.getByText(warning)).toBeVisible();
  const { allow, refuse } = getButtons(page);
  await allow.click();
  // The buttons are gone, so the result has the focus.
  await expect(getHeading(page, allowed)).toBeFocused();
  await expect(allow).toBeHidden();
  await expect(refuse).toBeHidden();

  // The program did not ask yet, so the code is still there.
  await page.reload();
  await expect(getHeading(page, allowed)).toBeVisible();
  await expect(allow).toBeHidden();
  expect(await getToken(request, code)).toHaveProperty("access_token");
  await page.reload();
  await expect(getHeading(page, "This code does not work")).toBeVisible();
  await expect(page.getByText("npx ariakit@latest login")).toBeVisible();
  await page.getByRole("link", { name: "Enter another code" }).click();
  await expect(page.getByRole("textbox", { name: "Code" })).toBeVisible();
});

test("only the account that opens a code first can answer it", async ({
  page,
  browser,
  request,
}) => {
  // Two accounts take long on CI.
  test.slow();
  await using context = await browser.newContext();
  const otherPage = await context.newPage();
  await signUpTwo(page, otherPage);
  const code = await startCliSignIn(request, "Linux", "mcp");
  const { user_code } = code;
  await page.goto(code.verification_uri);
  // A person can type the code like this. The last letter opens it.
  await page
    .getByRole("textbox", { name: "Code" })
    .fill(`${user_code.slice(0, 4)}-${user_code.slice(4)}`.toLowerCase());
  await expect(getCodeText(page, user_code)).toBeVisible();
  await expect(getHeading(page, "Allow the Ariakit MCP server?")).toBeVisible();
  await expect(page.getByText("Is this the wrong account?")).toBeVisible();

  await otherPage.goto(code.verification_uri_complete);
  await expect(
    getHeading(otherPage, "This code is open in another account"),
  ).toBeVisible();
  // The other account learns nothing about the program.
  await expect(otherPage.getByText("Linux")).toBeHidden();
  await expect(getButtons(otherPage).allow).toBeHidden();

  // The person answers in one tab, and then in the other one.
  const secondTab = await page.context().newPage();
  await secondTab.goto(code.verification_uri_complete);
  await getButtons(secondTab).refuse.click();
  await expect(getHeading(secondTab, refused)).toBeFocused();
  await getButtons(page).allow.click();
  await expect(getHeading(page, refused)).toBeVisible();
  await otherPage.reload();
  await expect(
    getHeading(otherPage, "Another account answered this code"),
  ).toBeVisible();
  expect(await getToken(request, code)).toMatchObject({
    error: "access_denied",
  });
});

test("the MCP server also needs a license", async ({ page, request }) => {
  // Two sign-ins of a program take long on CI.
  test.slow();
  const email = await createVisitor(page);
  const code = await startCliSignIn(request, "macOS", "mcp");
  await page.goto(code.verification_uri_complete);
  await signIn(page, email);
  await getButtons(page).allow.click();
  await expect(getHeading(page, "One more thing")).toBeFocused();
  await page.getByRole("link", { name: "Choose a license" }).click();
  await expect(page).toHaveURL("/plus/checkout/");

  const allowAnother = async () => {
    const code = await startCliSignIn(request, "macOS", "mcp");
    await page.goto(code.verification_uri_complete);
    await getButtons(page).allow.click();
  };
  // A payment that waits for a bank gives nothing yet.
  addPendingCheckout(email, "team");
  await allowAnother();
  await expect(getHeading(page, "One more thing")).toBeFocused();
  await page.getByRole("link", { name: "Go to your account" }).click();
  await expect(page.getByText("Payment on its way")).toBeVisible();

  addPurchase(email, "personal");
  await allowAnother();
  await expect(getHeading(page, allowed)).toBeFocused();
});

test("the page says what to do after each problem", async ({
  page,
  request,
}) => {
  test.slow();
  const email = await createVisitor(page);
  await page.goto("/device/?user_code=ABCDEFGH");
  await signIn(page, email);
  await expect(getHeading(page, "This code does not work")).toBeVisible();

  const code = await startCliSignIn(request);
  await page.goto(code.verification_uri_complete);
  const { allow, refuse } = getButtons(page);
  await expect(allow).toBeVisible();
  const answer = Promise.withResolvers<void>();
  const approvePath = "**/api/auth/device/approve";
  await page.route(
    approvePath,
    async (route) => {
      await answer.promise;
      await route.abort();
    },
    { times: 1 },
  );
  await allow.click();
  // The person can send only one answer at a time.
  await expect(refuse).toBeDisabled();
  answer.resolve();
  await expect(page.getByText(/^We do not know if this worked/)).toBeVisible();

  // Something in front of the server refuses the answer.
  await page.route(
    approvePath,
    (route) => route.fulfill({ status: 403, json: {} }),
    { times: 1 },
  );
  await allow.click();
  await expect(page.getByText("This did not work. Try again.")).toBeVisible();

  // The person signed out in another tab at the same moment.
  const otherTab = await page.context().newPage();
  await otherTab.goto("/plus/");
  await otherTab.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(otherTab).toHaveURL("/sign-in/");
  await allow.click();
  await expect(page).toHaveURL(/\/device\/sign-in\/\?user_code=/);
});
