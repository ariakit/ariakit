import { expect } from "vitest";
import type { LocatorSelectors } from "vitest/browser";

export async function expectSharedButtonTypes(query: LocatorSelectors) {
  await expect
    .element(query.getByRole("tab", { name: "Default tab" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(query.getByRole("tab", { name: "Submit tab" }))
    .toHaveAttribute("type", "submit");
  await expect
    .element(query.getByRole("tab", { name: "Reset tab" }))
    .toHaveAttribute("type", "reset");
  await expect
    .element(query.getByRole("tab", { name: "Div tab" }))
    .not.toHaveAttribute("type");
  await expect
    .element(query.getByRole("tab", { name: "Hook tab" }))
    .not.toHaveAttribute("type");
  await expect
    .element(query.getByRole("button", { name: "Input command" }))
    .toHaveAttribute("type", "submit");
  await expect
    .element(query.getByRole("button", { name: "Default command" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(query.getByRole("button", { name: "Default button" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(query.getByRole("button", { name: "Submit button" }))
    .toHaveAttribute("type", "submit");
  await expect
    .element(query.getByRole("button", { name: "Reset button" }))
    .toHaveAttribute("type", "reset");
  await expect
    .element(query.getByRole("link", { name: "Link button" }))
    .toHaveAttribute("href", "#button-link");
  await expect
    .element(query.getByRole("button", { name: "Toolbar item" }))
    .toHaveAttribute("type", "button");
  await expect
    .element(query.getByRole("button", { name: "Root menu" }))
    .toHaveAttribute("type", "button");
  const nestedMenuButton = query.getByRole("menuitem", { name: "Nested menu" });
  await expect.element(nestedMenuButton).toHaveProperty("tagName", "DIV");
  await expect.element(nestedMenuButton).not.toHaveAttribute("type");
}

export async function expectNativeButtonTypes(query: LocatorSelectors) {
  await expectSharedButtonTypes(query);
  await expect
    .element(query.getByRole("tab", { name: "Button tab" }))
    .toHaveAttribute("type", "button");
  const divButton = query.getByRole("button", { name: "Div button" });
  await expect.element(divButton).not.toHaveAttribute("type");
  await expect.element(divButton).toHaveAttribute("role", "button");
  await expect.element(divButton).toHaveAttribute("tabindex", "0");
}
