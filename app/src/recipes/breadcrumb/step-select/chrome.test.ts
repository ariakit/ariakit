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

test("shows a surface on the current step only while it's open", async () => {
  const trigger = page.getByRole("combobox", { name: "Switch section" });
  const getSurface = () => getComputedStyle(trigger.element()).backgroundColor;
  const transparent = /\/ 0\)$/;
  expect(getSurface()).toMatch(transparent);
  await trigger.click();
  await page.getByRole("option", { name: "Areas" }).hover();
  await expect.poll(getSurface).not.toMatch(transparent);
});
