import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("goes to a neighbor on Enter and returns focus", async () => {
  const trigger = page.getByRole("combobox", { name: "Switch section" });
  trigger.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Areas" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  // Moving through the list must not navigate.
  await expect.poll(() => location.href).not.toMatch(/#areas$/);
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => location.href).toMatch(/#areas$/);
  await expect.element(trigger).toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "Areas" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("navigation", { name: "Breadcrumb" }))
    .toMatchTextContent("Areas");
});

test("goes to a neighbor on click", async () => {
  await page.getByRole("combobox", { name: "Switch section" }).click();
  await page.getByRole("option", { name: "Reading list" }).click();
  await expect.poll(() => location.href).toMatch(/#reading-list$/);
  await expect
    .element(page.getByRole("navigation", { name: "Breadcrumb" }))
    .toMatchTextContent("Reading list");
});

// A default value would change here without leaving the page.
test("keeps the current step when typing on the closed button", async () => {
  page.getByRole("combobox", { name: "Switch section" }).element().focus();
  await userEvent.keyboard("a");
  await expect
    .element(page.getByRole("navigation", { name: "Breadcrumb" }))
    .toMatchTextContent("Projects");
  await expect
    .element(page.getByRole("navigation", { name: "Breadcrumb" }))
    .not.toMatchTextContent("Areas");
  await expect.poll(() => location.href).not.toMatch(/#areas$/);
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("option", { name: "Projects" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("option", { name: "Areas" }))
    .toHaveAttribute("aria-selected", "false");
});

// The current step sits between the mark and the button.
test("keeps the mark when the button beside the current step is hovered", async () => {
  const mark = page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByCss("li[aria-hidden]");
  await page.getByRole("combobox", { name: "Switch section" }).hover();
  // A hiding mark would start its 200ms transition here. No state tracks a mark
  // that stays, so wait past the transition before the assertion.
  await new Promise((resolve) => setTimeout(resolve, 300));
  await expect.element(mark).toHaveStyle("opacity: 1");
});

test("centers the arrow in the button", () => {
  const trigger = page.getByRole("combobox", { name: "Switch section" });
  const element = trigger.element();
  const icon = element.querySelector("svg")?.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  const start = (icon?.left ?? 0) - box.left;
  const end = box.right - (icon?.right ?? 0);
  const offset = Math.abs(start - end);
  expect(offset).toBeLessThan(1);
});

test("gives the button a target of at least 24 pixels", () => {
  const box = getBox(page.getByRole("combobox", { name: "Switch section" }));
  expect(box.height).toBeGreaterThanOrEqual(24);
  expect(box.width).toBeGreaterThanOrEqual(24);
});

test("lists the neighbors and marks the current one", async () => {
  await page.getByRole("combobox", { name: "Switch section" }).click();
  await expect
    .element(page.getByRole("option", { name: "Projects" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("option", { name: "Areas" }))
    .toHaveAttribute("href", "#areas");
  await expect
    .element(page.getByRole("option", { name: "Reading list" }))
    .toHaveAttribute("href", "#reading-list");
});
