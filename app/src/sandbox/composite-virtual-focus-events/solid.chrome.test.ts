import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("the item and the list can each cancel virtual navigation", async () => {
  const actions = page.getByRole("listbox", { name: "Actions" });
  const events = page.getByRole("status", { name: "Key events" });
  await page.getByRole("option", { name: "Copy" }).click();
  await expect.element(actions).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(events)
    .toHaveTextContent("capture actions, capture copy, item, bubble copy");
  await expect
    .element(actions)
    .toHaveAttribute("aria-activedescendant", "copy");
  await userEvent.keyboard("{End}");
  await expect
    .element(events)
    .toHaveTextContent(
      "capture actions, capture copy, item, bubble copy, capture actions, bubble actions",
    );
  await expect
    .element(actions)
    .toHaveAttribute("aria-activedescendant", "copy");
});

test("cancelling focus keeps DOM focus on the option", async () => {
  const paste = page.getByRole("option", { name: "Paste" });
  await paste.click();
  await expect.element(paste).toHaveFocus();
  await expect
    .element(page.getByRole("listbox", { name: "Actions" }))
    .toHaveAttribute("aria-activedescendant", "copy");
});
