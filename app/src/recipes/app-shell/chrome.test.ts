import { beforeEach, describe, expect, test } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("collapses and restores the navigation sidebar", async () => {
  const toggle = page.getByRole("button", { name: "Toggle navigation" });
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("navigation", { name: "Guides" }))
    .toBeVisible();
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  await expect
    .element(page.getByRole("navigation", { name: "Guides" }))
    .not.toBeInTheDocument();
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("navigation", { name: "Guides" }))
    .toBeVisible();
});

// Three spacing steps are 10.5px at the default shell size. The header, the
// sidebar, and the main gutter must all round them the same way.
// https://github.com/ariakit/ariakit/issues/8179
describe("at the default shell size", () => {
  test("keeps the header and the sidebar rows on one edge", async () => {
    const toggle = page.getByRole("button", { name: "Toggle navigation" });
    const sidebarLink = page.getByRole("link", { name: "Installation" });
    await expect.element(toggle).toBeVisible();
    await expect.element(sidebarLink).toBeVisible();
    const toggleBox = getBox(toggle);
    const sidebarLinkBox = getBox(sidebarLink);
    expect(sidebarLinkBox.x).toBe(toggleBox.x);
  });

  describe("without a sidebar", () => {
    beforeEach(() => page.viewport(600, 800));

    test("keeps the header and the main content on one edge", async () => {
      const headerLink = page.getByRole("link", { name: "Acme Docs" });
      const heading = page.getByRole("heading", { name: "Getting started" });
      await expect.element(headerLink).toBeVisible();
      await expect.element(heading).toBeVisible();
      const headerLinkBox = getBox(headerLink);
      await expect.poll(() => getBox(heading).x).toBe(headerLinkBox.x);
    });
  });
});
