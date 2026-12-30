import axe from "axe-core";
import { expect, test } from "vitest";
import { page } from "vitest/browser";

// https://github.com/ariakit/ariakit/issues/6330
test("exposes standalone TagRemove with visible text as a named button", async () => {
  const removeButton = page.getByRole("button", {
    name: "Remove React filter",
  });
  await expect.element(removeButton).toBeVisible();
  await expect.element(removeButton).not.toHaveAttribute("aria-hidden", "true");
  await expect.element(removeButton).not.toHaveAttribute("aria-label");
  // Focus explicitly so this assertion does not depend on platform click focus
  // behavior.
  removeButton.element().focus();
  await expect.element(removeButton).toHaveFocus();
  const tagRemove = page
    .getByCss('[aria-label="Press Delete or Backspace to remove"]')
    .first();
  await expect.element(tagRemove).toHaveAttribute("aria-hidden", "true");
  await expect.element(tagRemove.getByCss("svg")).toHaveLength(1);
  await expect
    .element(page.getByRole("button", { name: "Remove React" }))
    .toHaveLength(0);
});

test("exposes standalone TagRemove with an aria-label", async () => {
  const removeButton = page.getByRole("button", { name: "Remove Vue filter" });
  await expect.element(removeButton).toBeVisible();
  await expect.element(removeButton).not.toHaveAttribute("aria-hidden", "true");
  await expect
    .element(removeButton)
    .toHaveAttribute("aria-label", "Remove Vue filter");
  await expect.element(removeButton).toHaveTextContent("x");
  await expect
    .element(page.getByRole("button", { name: "Remove Vue" }))
    .toHaveLength(0);

  const results = await axe.run(document, { runOnly: ["aria-hidden-focus"] });
  expect(results.violations).toHaveLength(0);
});

test("does not render a default icon outside a Tag", async () => {
  const removeButton = page.getByRole("button", {
    name: "Remove Angular filter",
  });
  await expect.element(removeButton).not.toHaveAttribute("aria-hidden", "true");
  await expect
    .element(removeButton)
    .toHaveAttribute("aria-label", "Remove Angular filter");
  await expect.element(removeButton.getByCss("svg")).not.toBeInTheDocument();
});

test("preserves a standalone render element name", async () => {
  const removeButton = page.getByRole("button", {
    name: "Remove Svelte filter",
  });
  await expect.element(removeButton).not.toHaveAttribute("aria-hidden", "true");
  await expect.element(removeButton).not.toHaveAttribute("aria-label");
  await expect
    .element(page.getByRole("button", { name: "Remove Svelte" }))
    .not.toBeInTheDocument();
});

test("preserves a standalone root labelledby name", async () => {
  const removeButton = page.getByRole("button", {
    name: "Remove Solid filter",
  });
  await expect.element(removeButton).not.toHaveAttribute("aria-hidden", "true");
  await expect.element(removeButton).not.toHaveAttribute("aria-label");
  await expect
    .element(removeButton)
    .toHaveAttribute("aria-labelledby", "solid-label");
  await expect.element(removeButton).toHaveTextContent("x");
  await expect
    .element(page.getByRole("button", { name: "Remove Solid" }))
    .not.toBeInTheDocument();
});
