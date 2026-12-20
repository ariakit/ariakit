import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { addStyle } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// A default height moves the main header by nothing. At a fractional root size,
// the height can still differ from 16 steps by a tiny float residue, which must
// not move the main header off the body.
// https://github.com/ariakit/ariakit/issues/8179
describe("in a narrow main column", () => {
  beforeEach(() => page.viewport(700, 800));

  for (const rootSize of [16, 16.3, 17.5, 19.5]) {
    test(`keeps the main header and the body on one edge at a ${rootSize}px root`, async () => {
      addStyle(`html { font-size: ${rootSize}px; }`);
      const actions = page.getByRole("group", { name: "Message actions" });
      const subject = page.getByRole("main").getByRole("heading");
      await expect.element(actions).toBeVisible();
      await expect.element(subject).toBeVisible();
      // The sidebar width follows the root font size through a transition.
      await expect
        .poll(() => {
          const actionsBox = getBox(actions);
          const subjectBox = getBox(subject);
          return subjectBox.x - actionsBox.x;
        })
        .toBe(0);
    });
  }
});

test("counts the messages in the selected folder", async () => {
  await expect.element(page.getByText("6 messages")).toBeInTheDocument();
  await page.getByRole("link", { name: /^Sent/ }).click();
  await expect.element(page.getByText("1 message")).toBeInTheDocument();
});

test("keeps the message list out of the navigation landmarks", async () => {
  const messages = page.getByRole("complementary", { name: "Messages" });
  await expect
    .element(messages.getByRole("link", { name: /^Maya Chen/ }))
    .toBeInTheDocument();
  await expect.element(messages.getByRole("navigation")).toHaveLength(0);
  await expect
    .element(
      page
        .getByRole("navigation", { name: "Mailboxes" })
        .getByRole("navigation"),
    )
    .toHaveLength(0);
});
