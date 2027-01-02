import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const labels = [
  "Search",
  "Notifications, 3 unread",
  "New message",
  "Reply",
  "Archive",
  "Delete",
];

test("shows the name of each button in its tooltip", async () => {
  for (const name of labels) {
    await userEvent.tab();
    await expect
      .element(page.getByRole("button", { name, exact: true }))
      .toHaveFocus();
    await expect
      .element(page.getByRole("tooltip", { name, exact: true }))
      .toBeVisible();
  }
});
