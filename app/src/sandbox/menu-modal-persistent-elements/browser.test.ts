import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/4291
test("shift tab moves focus from modal menu to persistent disclosure", async () => {
  const menuButton = page.getByRole("button", { name: "Actions" });

  await menuButton.click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect.element(page.getByRole("menu")).toHaveFocus();

  await userEvent.tab({ shift: true });

  await expect.element(menuButton).toHaveFocus();
});

// The menu button joins the modal context on its own now, so the elements the
// `getPersistentElements` prop returns have to be kept alongside it.
// https://github.com/ariakit/ariakit/issues/4270
test("keeps persistent elements the prop returns", async () => {
  const actionsButton = page.getByRole("button", { name: "Actions" });

  await actionsButton.click();
  await expect.element(page.getByRole("menu")).toBeVisible();

  await userEvent.tab({ shift: true });
  await expect.element(actionsButton).toHaveFocus();

  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole("button", { name: "Refresh" }))
    .toHaveFocus();
});

// The menu sets its own tree snapshot key for the disclosure. A caller that
// returns different persistent elements over time sets one too, and the menu
// has to carry it along rather than replace it, or the dialog never reads the
// persistent elements again and the new one stays out of the tab order.
// https://github.com/ariakit/ariakit/pull/7303#discussion_r3887846878
test("caller's tree snapshot key still refreshes persistent elements", async () => {
  const actionsButton = page.getByRole("button", { name: "Actions" });
  const extraButton = page.getByRole("button", { name: "Extra" });

  await actionsButton.click();
  await expect.element(page.getByRole("menu")).toBeVisible();
  await expect.element(extraButton).toHaveAttribute("inert", "");

  await page.getByRole("menuitem", { name: "Add extra" }).click();
  await expect.element(extraButton).not.toHaveAttribute("inert", "");

  await userEvent.tab({ shift: true });
  await expect.element(actionsButton).toHaveFocus();

  await userEvent.tab({ shift: true });
  await expect.element(extraButton).toHaveFocus();
});
