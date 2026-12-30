import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("marks the page as text and keeps the separators hidden", async () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" });
  for (const name of ["Home", "Garden", "Tools"]) {
    const link = trail.getByRole("link", { name });
    await expect.element(link).toBeVisible();
    await expect
      .element(link)
      .toHaveAttribute("href", `#${name.toLowerCase()}`);
  }
  await expect
    .element(trail.getByRole("link", { name: "Pruning shears" }))
    .toHaveLength(0);
  await expect
    .element(trail.getByText("Pruning shears"))
    .toHaveAttribute("aria-current", "page");
  await expect.element(trail.getByRole("listitem")).toHaveLength(4);
});

test("gives each link a target of at least 24 pixels", () => {
  for (const name of ["Home", "Garden", "Tools"]) {
    const box = getBox(page.getByRole("link", { name }));
    expect(box.height).toBeGreaterThanOrEqual(24);
    expect(box.width).toBeGreaterThanOrEqual(24);
  }
});

test("lines up the home icon with the text around the trail", () => {
  const trail = page.getByRole("navigation", { name: "Breadcrumb" }).element();
  const icon = trail.querySelector("svg")?.getBoundingClientRect();
  const offset = Math.abs(
    (icon?.left ?? 0) - trail.getBoundingClientRect().left,
  );
  expect(offset).toBeLessThan(0.5);
});

test("centers the home icon in its step", () => {
  const link = page.getByRole("link", { name: "Home" }).element();
  const icon = link.querySelector("svg")?.getBoundingClientRect();
  const box = link.getBoundingClientRect();
  const start = (icon?.left ?? 0) - box.left;
  const offset = Math.abs(start - (box.right - (icon?.right ?? 0)));
  expect(offset).toBeLessThan(0.5);
});

test("hides the marks beside a step with a focus surface", async () => {
  const mark = page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByCss("li[aria-hidden]")
    .first();
  await expect.element(mark).toHaveStyle("opacity: 1");
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Home" })).toHaveFocus();
  await expect.element(mark).toHaveStyle("opacity: 0");
});

test("hides the mark beside a step with a hover surface", async () => {
  const mark = page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByCss("li[aria-hidden]")
    .first();
  await page.getByRole("link", { name: "Home" }).hover();
  await expect.element(mark).toHaveStyle("opacity: 0");
});

test("keeps the marks beside a quiet link on hover", async () => {
  const marks = page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByCss("li[aria-hidden]");
  const tools = page.getByRole("link", { name: "Tools" });
  await tools.hover();
  await expect.element(tools).toHaveStyle("text-decoration-line: underline");
  // A hiding mark would start its 200ms transition here. No state tracks a mark
  // that stays, so wait past the transition before the assertions.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(marks.nth(1)).toHaveStyle("opacity: 1");
  await expect.element(marks.nth(2)).toHaveStyle("opacity: 1");
});

test("keeps the mark beside the current step on hover", async () => {
  const mark = page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByCss("li[aria-hidden]")
    .last();
  await page.getByText("Pruning shears").hover();
  // A hiding mark would start its 200ms transition here. No state tracks a mark
  // that stays, so wait past the transition before the assertion.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(mark).toHaveStyle("opacity: 1");
});

test("lets the text of the trail be selected", async () => {
  await expect
    .element(page.getByRole("link", { name: "Garden" }))
    .toHaveStyle("user-select: text");
  await expect
    .element(page.getByText("Pruning shears"))
    .toHaveStyle("user-select: text");
});

test("shows no surface on hover, and lifts the ink and underlines the link", async () => {
  const link = page.getByRole("link", { name: "Garden" });
  const restColor = getComputedStyle(link.element()).color;
  const restBackground = getComputedStyle(link.element()).backgroundColor;
  await expect.element(link).toHaveStyle("text-decoration-line: none");
  await link.hover();
  await expect
    .poll(() => getComputedStyle(link.element()).getPropertyValue("color"))
    .not.toBe(restColor);
  await expect
    .poll(() =>
      getComputedStyle(link.element()).getPropertyValue("background-color"),
    )
    .toBe(restBackground);
  await expect.element(link).toHaveStyle("text-decoration-line: underline");
  const current = page.getByText("Pruning shears");
  const currentColor = getComputedStyle(current.element()).color;
  await current.hover();
  await expect
    .poll(() => getComputedStyle(current.element()).getPropertyValue("color"))
    .toBe(currentColor);
  await expect.element(current).toHaveStyle("cursor: default");
});

test("puts a hidden separator before each step after the first", () => {
  const steps = page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("listitem")
    .elements();
  expect(steps[0]?.previousElementSibling).toBeNull();
  for (const step of steps.slice(1)) {
    expect(step.previousElementSibling).toHaveAttribute("aria-hidden", "true");
  }
});

test("stops only on the links when tabbing", async () => {
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Home" })).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("link", { name: "Garden" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Tools" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByText("Pruning shears")).not.toHaveFocus();
});
