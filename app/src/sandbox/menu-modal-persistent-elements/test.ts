import { expect, test } from "vitest";
import { page } from "vitest/browser";
import {
  getMenuAccessibility,
  isDismissExposed,
} from "#app/test-utils/browser/accessibility.ts";

// The dialog collects persistent elements from an effect that doesn't depend on
// the disclosure, so swapping one connected disclosure for another used to
// leave the old one in the modal context and the new one inert, while
// `aria-labelledby` already pointed at the new one.
// https://github.com/ariakit/ariakit/pull/7303#discussion_r3884581660
test("swapping the disclosure keeps the menu named", async () => {
  const actionsButton = page.getByRole("button", { name: "Actions" });
  const otherButton = page.getByRole("button", { name: "Other" });

  await actionsButton.click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect.element(actionsButton).not.toHaveAttribute("inert");
  await expect.element(otherButton).toHaveAttribute("inert");
  await expect.poll(getMenuAccessibility).toMatchObject({ name: "Actions" });
  await expect.poll(isDismissExposed).toBe(true);

  await page.getByRole("menuitem", { name: "Use other trigger" }).click();

  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect.element(otherButton).not.toHaveAttribute("inert");
  await expect.element(actionsButton).toHaveAttribute("inert");
  await expect.poll(getMenuAccessibility).toMatchObject({ name: "Other" });

  // The swap is the one pass that walks the tree while the fallback dismiss
  // button already exists, since the snapshot taken on open predates it. The
  // walk has to leave the button alone, or the menu loses the only way out
  // assistive technology can reach.
  // https://github.com/ariakit/ariakit/issues/7310
  await expect
    .element(page.getByRole("button", { name: "Dismiss popup" }))
    .not.toHaveAttribute("inert");
  await expect.poll(isDismissExposed).toBe(true);
});
