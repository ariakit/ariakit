import { withoutPlus } from "#app/test-utils/plus.ts";
import { flushFrames, withFramework } from "#app/test-utils/preview.ts";
import {
  getBackButton,
  getCode,
  getCodeButton,
  getCommand,
  leaveAndReturn,
  routeAccess,
  routeNames,
} from "#app/tests/preview-card-panel.e2e-helper.ts";

const signInPath =
  "/sign-in/?next=%2Freact%2Fpreviews%2Fpreview-card-plus%2F%23dialog-wizard";

withFramework(import.meta.dirname, async ({ test }) => {
  test("a visitor sees an offer in place of the panel", async ({ page }) => {
    const card = page.getByRole("region", { name: "Wizard" });
    const offer = card.getByRole("link", { name: "Get Ariakit Plus" });
    for (const open of [
      card.getByRole("button", { name: "Copy prompt" }),
      getCodeButton(card),
    ]) {
      await open.click();
      await test.expect(offer).toHaveAttribute("href", "/plus/checkout/");
      await test
        .expect(card.getByRole("link", { name: "Sign in" }))
        .toHaveAttribute("href", signInPath);
      await test
        .expect(card.getByRole("heading", { name: "Let your agent build it" }))
        .toBeVisible();
      await test.expect(getCommand(card)).toHaveCount(0);
      await test.expect(getCode(card)).toHaveCount(0);
      await getBackButton(card).click();
      await test.expect(offer).toHaveCount(0);
    }
  });

  test("a person who is signed in without Plus gets no link to sign in", async ({
    page,
  }) => {
    await routeAccess(page, "none");
    const card = page.getByRole("region", { name: "Wizard" });
    await getCodeButton(card).click();
    await test
      .expect(card.getByRole("link", { name: "Get Ariakit Plus" }))
      .toBeVisible();
    await test
      .expect(card.getByRole("link", { name: "Sign in" }))
      .toHaveCount(0);
  });

  test("an offer that comes late keeps the focus in the panel", async ({
    page,
  }) => {
    const { promise: released, resolve: release } =
      Promise.withResolvers<void>();
    await page.route("**/api/plus/access", async (route) => {
      await released;
      return route.fulfill({ json: { access: "none" } });
    });
    await routeNames(page, { "dialog/wizard": "add" });
    const card = page.getByRole("region", { name: "Wizard" });
    await getCodeButton(card).click();
    // The old label in the bar takes a moment to leave, and until then the bar
    // also has a "Copy prompt" button.
    await test.expect(getBackButton(card)).toBeVisible();
    // The panel doesn't wait longer for the access.
    const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
    await test.expect(copyPrompt).toBeVisible();
    await copyPrompt.focus();
    release();
    await test
      .expect(card.getByRole("heading", { name: "Let your agent build it" }))
      .toBeVisible();
    await page.keyboard.press("Escape");
    await test.expect(getCodeButton(card)).toBeFocused();
  });

  test("a person who got Plus in another tab sees the panel", async ({
    page,
  }) => {
    await routeAccess(page, "signedOut");
    await routeNames(page, { "dialog/wizard": "add" });
    const card = page.getByRole("region", { name: "Wizard" });
    const offer = card.getByRole("heading", {
      name: "Let your agent build it",
    });
    await getCodeButton(card).click();
    await test.expect(offer).toBeVisible();

    await routeAccess(page, "plus");
    await leaveAndReturn(page);
    await test
      .expect(card.getByRole("button", { name: "Copy prompt" }))
      .toBeVisible();
    await test.expect(offer).toHaveCount(0);
  });

  test("a person who got Plus in another tab can copy the prompt from the bar", async ({
    context,
    page,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await routeAccess(page, "signedOut");
    await routeNames(page, { "dialog/wizard": "add" });
    const card = page.getByRole("region", { name: "Wizard" });
    const offer = card.getByRole("heading", {
      name: "Let your agent build it",
    });
    const copyPrompt = card.getByRole("button", { name: "Copy prompt" });
    await copyPrompt.click();
    await test.expect(offer).toBeVisible();
    await getBackButton(card).click();
    await test.expect(offer).toHaveCount(0);

    await routeAccess(page, "plus");
    const answer = page.waitForResponse("**/api/plus/access");
    await leaveAndReturn(page);
    await answer;
    // A closed card doesn't show that the page read the answer.
    await flushFrames(page);
    await copyPrompt.click();
    await test
      .expect(card.getByRole("button", { name: "Copied" }))
      .toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    test.expect(copied).toContain("(dialog/wizard)");
  });

  test("a person with Plus sees the prompt, the command, and the code", async ({
    page,
  }) => {
    // The panel shows the command and the code in Code Block.
    test.skip(...withoutPlus);
    await routeAccess(page, "plus");
    // The example is only in this sandbox, so no release has it.
    await routeNames(page, { "dialog/wizard": "add" });
    await page.route("**/api/plus/code?*", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<span class="line">export default function Wizard() {}</span>',
      }),
    );
    const card = page.getByRole("region", { name: "Wizard" });
    await getCodeButton(card).click();
    await test.expect(getCode(card)).toContainText("function Wizard()");
    // Until the old label in the bar leaves, the bar also has this name.
    await test.expect(getBackButton(card)).toBeVisible();
    await test
      .expect(card.getByRole("button", { name: "Copy prompt" }))
      .toBeVisible();
    await test.expect(getCommand(card)).toContainText("add dialog/wizard");
    await test
      .expect(card.getByRole("link", { name: "Get Ariakit Plus" }))
      .toHaveCount(0);
  });
});
