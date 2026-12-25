import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("runs the handlers of a group before it moves the focus", async () => {
  const status = page.getByRole("status");
  await page.getByText("https://").hover();
  await userEvent.pointer("[MouseLeft>]");
  await expect.element(status).toHaveTextContent("Copying");
  await userEvent.pointer("[/MouseLeft]");
  await expect.element(status).toHaveTextContent("Copied");
  // The handler prevents the click, so the group leaves the focus alone.
  await expect
    .element(page.getByRole("textbox", { name: "Invite link" }))
    .not.toHaveFocus();
});
