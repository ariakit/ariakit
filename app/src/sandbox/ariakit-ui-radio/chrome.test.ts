import { expect, test } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import {
  getBackgroundContrast,
  getEdgeContrast,
} from "#app/test-utils/browser/contrast.ts";

// A checked radio keeps the brand fill, which matches a brand surface, so its
// neutral edge keeps the 3:1 boundary that WCAG 1.4.11 asks for the state of a
// control.
// https://github.com/ariakit/ariakit/issues/8080
test("keeps the brand fill of a checked radio and its edge at 3:1 on a brand layer", async () => {
  const radio = page
    .getByRole("article", { name: "Group on a brand layer" })
    .getByRole("radio", { name: "Pro" });
  for (const colorScheme of ["light", "dark"] as const) {
    await commands.emulateMedia({ colorScheme });
    await expect.element(radio).toBeChecked();
    await expect
      .poll(() => getEdgeContrast(radio), { message: colorScheme })
      .toBeGreaterThanOrEqual(3);
    expect(getBackgroundContrast(radio), colorScheme).toBeCloseTo(1, 1);
  }
});

test("names the cards of a grid by the group around it and moves between them", async () => {
  const box = page.getByRole("article", { name: "Cards" });
  // The grid only lays out the cards, so the group is the only radio group.
  await expect.element(box.getByRole("radiogroup")).toHaveLength(1);
  const group = box.getByRole("radiogroup", { name: "Plan" });
  await expect.element(group.getByRole("radio")).toHaveLength(3);
  await expect.element(group.getByRole("radio", { name: "Pro" })).toBeChecked();
  // The input is visually hidden, so a user clicks the card around it.
  await group.getByText("Hobby").click();
  await expect
    .element(group.getByRole("radio", { name: "Hobby" }))
    .toBeChecked();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(group.getByRole("radio", { name: "Pro" })).toHaveFocus();
  await expect.element(group.getByRole("radio", { name: "Pro" })).toBeChecked();
});

test("names a field by its label and describes it by its description", async () => {
  const box = page.getByRole("article", { name: "Descriptions" });
  const hobby = box.getByRole("radio", { name: "Hobby" });
  await expect
    .element(hobby)
    .toHaveAccessibleDescription("For side projects and experiments");
  // The label points at the input, so the name doesn't depend on the label
  // wrapping it.
  expect(hobby.element().closest("label")).toHaveAttribute(
    "for",
    hobby.element().id,
  );
  // The description is still part of the row, so clicking it checks the radio.
  await box.getByText("For side projects and experiments").click();
  await expect.element(hobby).toBeChecked();
});

test("leaves a field without a description undescribed", async () => {
  const radio = page
    .getByRole("article", { name: "Group" })
    .getByRole("radio", { name: "Pro" });
  await expect.element(radio).not.toHaveAttribute("aria-describedby");
});

test("names a card by its label and describes it by its description", async () => {
  const box = page.getByRole("article", { name: "Cards" });
  const hobby = box.getByRole("radio", { name: "Hobby" });
  await expect
    .element(hobby)
    .toHaveAccessibleDescription("For side projects and experiments");
  await box.getByText("For side projects and experiments").click();
  await expect.element(hobby).toBeChecked();
});
