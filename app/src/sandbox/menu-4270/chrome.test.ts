import { assert, expect, test } from "vitest";
import { page } from "vitest/browser";
import { getMenuAccessibility } from "#app/test-utils/browser/accessibility.ts";

// https://github.com/ariakit/ariakit/issues/4270
test("modal menu exposes only its items to assistive technology", async () => {
  await page.getByRole("button", { name: "Preview" }).click();
  const menu = page.getByRole("menu");
  await expect.element(menu).toBeVisible();
  await expect.element(menu.getByRole("menuitem")).toHaveLength(3);
  await expect.element(menu.getByRole("button")).toHaveLength(0);
  // The fallback dismiss button is still rendered, next to the menu rather than
  // inside it, so the menu owns only its own items.
  // https://github.com/ariakit/ariakit/issues/7310
  const dismiss = page.getByRole("button", { name: "Dismiss popup" });
  await expect.element(dismiss).toBeVisible();
  await expect.element(menu).not.toContainElement(dismiss);
  await expect.poll(getMenuAccessibility).toMatchObject({
    childRoles: ["menuitem", "menuitem", "menuitem"],
  });
});

// https://github.com/ariakit/ariakit/issues/4270
test("modal menu keeps the accessible name from its menu button", async () => {
  const previewButton = page.getByRole("button", { name: "Preview" });
  const publishButton = page.getByRole("button", { name: "Publish" });
  const menu = page.getByRole("menu");

  await previewButton.click();
  await expect.element(menu).toBeVisible();
  // The menu is named after the menu button through `aria-labelledby`, so the
  // button has to stay outside the `inert` subtree for that name to resolve.
  await expect.element(previewButton).not.toHaveAttribute("inert");
  await expect.poll(getMenuAccessibility).toMatchObject({ name: "Preview" });
  // Only the menu button joins the modal context. The rest stays inert.
  await expect.element(publishButton).toHaveAttribute("inert", "");
  // An inert button cannot take focus away from the menu.
  publishButton.element().focus();
  await expect.element(menu).toHaveFocus();

  // Touch assistive technology can activate the exposed disclosure without
  // moving keyboard focus or hitting the backdrop with a pointer.
  const disclosure = previewButton.element();
  assert.instanceOf(disclosure, HTMLElement);
  disclosure.click();
  await expect.element(menu).not.toBeInTheDocument();
});
