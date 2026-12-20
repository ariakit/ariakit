import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("always hides a shy mark beside a hover surface", async () => {
  const trail = page.getByRole("navigation", {
    name: "Always shy in a wide gap",
  });
  const mark = trail.getByCss("li[aria-hidden]");
  await expect.element(mark).toHaveStyle("opacity: 1");
  await trail.getByRole("link", { name: "Garden" }).hover();
  await expect.element(mark).toHaveStyle("opacity: 0");
});

test("never hides a mark that isn't shy", async () => {
  const trail = page.getByRole("navigation", {
    name: "Never shy in a small gap",
  });
  await trail.getByRole("link", { name: "Garden" }).hover();
  // A hiding mark would start its 200ms transition here. No state tracks a mark
  // that stays, so wait past the transition before the assertion.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect
    .element(trail.getByCss("li[aria-hidden]"))
    .toHaveStyle("opacity: 1");
});

test("adds no space beside a clipped label narrower than the minimum", () => {
  const element = page
    .getByRole("link", { name: "il" })
    .getByCss(".ui-breadcrumb-label--truncate")
    .element();
  const range = document.createRange();
  range.selectNodeContents(element);
  const text = range.getBoundingClientRect().width;
  expect(element.getBoundingClientRect().width - text).toBeLessThan(1);
});

test("lets a link set its own ink", async () => {
  const standard = page.getByRole("link", { name: "Default ink" });
  const full = page.getByRole("link", { name: "Full ink" });
  const color = getComputedStyle(standard.element()).color;
  await expect.element(standard).toHaveStyle({ color });
  await expect.element(full).not.toHaveStyle({ color });
});

test("shows a level without a page as a step that isn't a link or the page", async () => {
  const trail = page.getByRole("navigation", { name: "Level without a page" });
  await expect.element(trail.getByRole("listitem")).toHaveLength(3);
  await expect
    .element(trail.getByRole("link", { name: "Tools" }))
    .toHaveLength(0);
  await expect
    .element(trail.getByText("Tools"))
    .not.toHaveAttribute("aria-current");
  await expect
    .element(trail.getByText("Shears"))
    .toHaveAttribute("aria-current", "page");
});

test("marks only the link of the current URL", async () => {
  const trail = page.getByRole("navigation", {
    name: "Current page as a link",
  });
  await expect
    .element(trail.getByRole("link", { name: "Tools" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(trail.getByRole("link", { name: "Garden" }))
    .not.toHaveAttribute("aria-current");
});

test("hides a plain element passed to separator", async () => {
  const trail = page.getByRole("navigation", { name: "Separator element" });
  await expect.element(trail.getByRole("listitem")).toHaveLength(2);
  await expect
    .element(trail.getByText("›"))
    .toHaveAttribute("aria-hidden", "true");
});
