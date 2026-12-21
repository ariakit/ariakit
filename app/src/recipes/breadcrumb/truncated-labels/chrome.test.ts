import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps focus on the link when the text stops being clipped", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  const link = page.getByRole("link", {
    name: "Regional operations and logistics",
  });
  link.element().focus();
  await expect.element(link).toHaveFocus();
  const wrapper = trail.element().parentElement;
  if (!wrapper) throw new Error("The breadcrumb has no container");
  wrapper.style.width = "70rem";
  wrapper.style.maxWidth = "none";
  const label = link.getByCss(".ui-breadcrumb-label--truncate");
  await expect
    .poll(() => label.element().scrollHeight > label.element().clientHeight)
    .toBe(false);
  // Code that reacts to the new width, such as a resize observer that removes
  // the tooltip, runs after layout and could replace the link. No state tracks
  // a link that stays, so wait for such a callback and its render.
  await new Promise((resolve) => setTimeout(resolve, 200));
  await expect.element(link).toHaveFocus();
  page.getByRole("link", { name: "Northwind" }).element().focus();
  link.element().focus();
  // Keyboard focus opens a tooltip with no delay, and no state tracks a tooltip
  // that stays closed, so wait a moment before the assertion.
  await new Promise((resolve) => setTimeout(resolve, 100));
  await expect
    .element(
      page.getByRole("tooltip", { name: "Regional operations and logistics" }),
    )
    .toHaveLength(0);
});

test("shows the full text in a tooltip on keyboard focus", async () => {
  const link = page.getByRole("link", {
    name: "Regional operations and logistics",
  });
  link.element().focus();
  await expect
    .element(
      page.getByRole("tooltip", { name: "Regional operations and logistics" }),
    )
    .toBeVisible();
});

test("keeps the full text in the name of a clipped link", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect
    .element(
      trail.getByRole("link", { name: "Regional operations and logistics" }),
    )
    .toBeInTheDocument();
  await expect
    .element(
      trail.getByRole("link", { name: "Northern Europe distribution centers" }),
    )
    .toBeInTheDocument();
});
