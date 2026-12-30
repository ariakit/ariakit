import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("updates select relationships when the label id changes", async () => {
  const section = page.getByRole("region", { name: "Select" });
  const select = section.getByRole("combobox", { name: "Select label" });
  const list = section.getByRole("listbox", { name: "Select label" });

  await expect
    .element(select)
    .toHaveAttribute("aria-labelledby", "select-label-before");
  await expect
    .element(list)
    .toHaveAttribute("aria-labelledby", "select-label-before");

  await section.getByRole("button", { name: "Change select label id" }).click();

  await expect
    .element(select)
    .toHaveAttribute("aria-labelledby", "select-label-after");
  await expect
    .element(list)
    .toHaveAttribute("aria-labelledby", "select-label-after");
});

test("updates tag relationships when element ids change", async () => {
  const section = page.getByRole("region", { name: "Tag" });
  const label = section.getByText("Tag label");
  const input = section.getByRole("textbox", { name: "Tag label" });
  // Playwright filters an initially empty display: contents list from default
  // role queries.
  // https://github.com/ariakit/ariakit/issues/7164
  const list = section.getByRole("listbox", {
    name: "Tag label",
    includeHidden: true,
  });
  // The label names the control too, which groups the tag list and the input.
  const control = section.getByRole("group", { name: "Tag label" });

  await expect.element(label).toHaveAttribute("for", "tag-input-before");
  await expect
    .element(list)
    .toHaveAttribute("aria-labelledby", "tag-label-before");
  await expect
    .element(control)
    .toHaveAttribute("aria-labelledby", "tag-label-before");

  await section.getByRole("button", { name: "Change tag input id" }).click();

  await expect.element(label).toHaveAttribute("for", "tag-input-after");
  await expect.element(input).toHaveAttribute("id", "tag-input-after");

  await section.getByRole("button", { name: "Change tag label id" }).click();

  await expect
    .element(list)
    .toHaveAttribute("aria-labelledby", "tag-label-after");
  await expect
    .element(control)
    .toHaveAttribute("aria-labelledby", "tag-label-after");
});

test("updates combobox relationships when the input id changes", async () => {
  const section = page.getByRole("region", { name: "Combobox" });
  const label = section.getByText("Combobox label");
  const combobox = section.getByRole("combobox", { name: "Combobox label" });
  const cancel = section.getByRole("button", { name: "Clear input" });

  await expect.element(label).toHaveAttribute("for", "combobox-before");
  await expect
    .element(cancel)
    .toHaveAttribute("aria-controls", "combobox-before");

  await section.getByRole("button", { name: "Change combobox id" }).click();

  await expect
    .poll(() => label.element().getAttribute("for"))
    .toBe("combobox-after");
  await expect
    .element(cancel)
    .toHaveAttribute("aria-controls", "combobox-after");
  await expect.element(combobox).toHaveAttribute("id", "combobox-after");
});

test("updates the tooltip anchor when the content id changes", async () => {
  const section = page.getByRole("region", { name: "Tooltip" });
  const anchor = section.getByRole("button", { name: "Tooltip label" });

  await expect
    .element(anchor)
    .toHaveAttribute("aria-labelledby", "tooltip-before");

  await section.getByRole("button", { name: "Change tooltip id" }).click();

  await expect
    .poll(() => anchor.element().getAttribute("aria-labelledby"))
    .toBe("tooltip-after");
});
