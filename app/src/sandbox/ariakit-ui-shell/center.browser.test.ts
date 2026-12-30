import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { setChecked } from "#app/test-utils/browser.ts";
import {
  expectAligned,
  expectCentered,
  getCenterOffset,
  getShell,
  sampleCenterOffset,
  selectScenario,
} from "./browser.test-helper.ts";

// The 300ms fold of the shell, plus a frame.
const FOLD_MS = 350;
// The 900ms fold of the "Slow window folds" option, plus a frame.
const SLOW_FOLD_MS = 950;

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("center");
});

for (const direct of [false, true]) {
  const place = direct ? "directly inside the outer shell" : "in a panel";
  test(`keeps the chat ${place} on the window center while sidebars open and close`, async () => {
    if (direct) {
      await setChecked(
        page.getByRole("checkbox", { name: "Directly inside" }),
        true,
      );
    }
    const conversation = page.getByRole("group", { name: "Conversation" });
    const outerShell = getShell();
    await expectCentered(conversation, outerShell);
    // The end sidebar of the window comes after main in the DOM.
    for (const name of [
      "Start sidebar",
      "End sidebar",
      "Settings",
      "Start sidebar",
      "End sidebar",
      "Settings",
    ]) {
      await page.getByRole("checkbox", { name }).click();
      const largest = await sampleCenterOffset(
        conversation,
        outerShell,
        FOLD_MS,
      );
      expect(largest).toBeLessThan(1);
      await expectCentered(conversation, outerShell);
    }
  });

  test(`ignores an open window sidebar that $show hides for the chat ${place}`, async () => {
    // The start sidebar is open but hidden below 48rem.
    await page.viewport(760, 900);
    if (direct) {
      await setChecked(
        page.getByRole("checkbox", { name: "Directly inside" }),
        true,
      );
    }
    await setChecked(page.getByRole("checkbox", { name: "Settings" }), false);
    await expect
      .element(page.getByRole("navigation", { name: "Start sidebar" }))
      .not.toBeInTheDocument();
    await expectCentered(
      page.getByRole("group", { name: "Conversation" }),
      getShell(),
    );
  });

  test(`keeps the chat ${place} on the window center in right-to-left pages`, async () => {
    await setChecked(
      page.getByRole("checkbox", { name: "Right to left" }),
      true,
    );
    if (direct) {
      await setChecked(
        page.getByRole("checkbox", { name: "Directly inside" }),
        true,
      );
    }
    const conversation = page.getByRole("group", { name: "Conversation" });
    const outerShell = getShell();
    await expectCentered(conversation, outerShell);
    await setChecked(page.getByRole("checkbox", { name: "End sidebar" }), true);
    await expectCentered(conversation, outerShell);
    await setChecked(
      page.getByRole("checkbox", { name: "Start sidebar" }),
      false,
    );
    await expectCentered(conversation, outerShell);
  });

  test(`keeps the chat ${place} on the window center during slower window folds`, async () => {
    // The window folds in 900ms, and the chat sets no duration of its own.
    await setChecked(
      page.getByRole("checkbox", { name: "Slow window folds" }),
      true,
    );
    if (direct) {
      await setChecked(
        page.getByRole("checkbox", { name: "Directly inside" }),
        true,
      );
    }
    const conversation = page.getByRole("group", { name: "Conversation" });
    const outerShell = getShell();
    await expectCentered(conversation, outerShell);
    for (const name of ["Start sidebar", "End sidebar"]) {
      await page.getByRole("checkbox", { name }).click();
      const largest = await sampleCenterOffset(
        conversation,
        outerShell,
        SLOW_FOLD_MS,
      );
      expect(largest).toBeLessThan(1);
    }
  });
}

// The chat queries the main of the page shell, which is nested in the window
// main.
test("keeps the chat in a page shell on the page shell center while the page sidebar opens and closes", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Page shell" }), true);
  const conversation = page.getByRole("group", { name: "Conversation" });
  // The window shell, the page shell, and the chat shell, in DOM order.
  const pageShell = page.getByCss(".ui-shell").nth(1);
  await expect
    .element(page.getByRole("navigation", { name: "Page sidebar" }))
    .toBeVisible();
  await expectCentered(conversation, pageShell);
  // Closes the page sidebar, then opens it again.
  for (const name of ["Page sidebar", "Page sidebar"]) {
    await page.getByRole("checkbox", { name }).click();
    const largest = await sampleCenterOffset(conversation, pageShell, FOLD_MS);
    expect(largest).toBeLessThan(1);
    await expectCentered(conversation, pageShell);
  }
});

test("centers the chat on its own shell by default", async () => {
  await setChecked(
    page.getByRole("checkbox", { name: "Center on the outer shell" }),
    false,
  );
  const conversation = page.getByRole("group", { name: "Conversation" });
  const outerShell = getShell();
  // Half the 320px start sidebar to the right of the window center.
  await expect
    .poll(() => getCenterOffset(conversation, outerShell))
    .toBeCloseTo(160, 0);
});

test("centers the conversation of a plain shell inside the chat on that shell", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Inner shell" }), true);
  // The open start sidebar of the window moves the chat, but a plain shell
  // inside it doesn't take that space, so its column stays on its center.
  await expectCentered(
    page.getByRole("group", { name: "Conversation" }),
    page.getByRole("group", { name: "Inner chat shell" }),
  );
});

test("keeps the chat header area on the conversation column", async () => {
  await setChecked(page.getByRole("checkbox", { name: "Chat header" }), true);
  const area = page.getByRole("group", { name: "Chat header area" });
  const conversation = page.getByRole("group", { name: "Conversation" });
  await expectAligned(area, conversation);
  await expectCentered(area, getShell());
  await setChecked(
    page.getByRole("checkbox", { name: "Start sidebar" }),
    false,
  );
  await expectAligned(area, conversation);
  await setChecked(page.getByRole("checkbox", { name: "End sidebar" }), true);
  await expectAligned(area, conversation);
  await expectCentered(area, getShell());
});
