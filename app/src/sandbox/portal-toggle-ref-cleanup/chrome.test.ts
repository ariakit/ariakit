import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("detaches portalRef before removing the node when the portal prop is toggled off", async () => {
  await expect.element(page.getByText("Portal content")).toBeVisible();

  await page.getByRole("button", { name: "Disable portal" }).click();
  // The content is rendered in place once the portal is disabled, and the
  // portalRef cleanup must have run while the node was still in the DOM.
  await expect.element(page.getByText("Portal content")).toBeVisible();
  await expect
    .element(page.getByText("Portal cleanup connected: yes"))
    .toBeVisible();
});

test("does not attach an inline portalRef to the removed node when the portal prop is toggled off", async () => {
  await expect.element(page.getByText("Inline portal content")).toBeVisible();
  await expect
    .element(page.getByText("Inline portal attach connected: yes"))
    .toBeVisible();

  await page.getByRole("button", { name: "Disable inline portal" }).click();
  // The content is rendered in place once the portal is disabled, and the new
  // inline portalRef must not have fired against the removed node.
  await expect.element(page.getByText("Inline portal content")).toBeVisible();
  await expect
    .element(page.getByText("Inline portal attach connected: yes"))
    .toBeVisible();
});
