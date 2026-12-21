import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// The "forwarded undefined" hovercard and checkbox tests assert that something
// does *not* happen, so there is no observable state to retry against: the
// assertion would also hold in the moment before the unwanted change lands.
// They flush frames first so the popover's auto-focus effect and the command's
// queued synthetic click have run.
//
// The "explicit" tests need no barrier for a different reason: the state they
// would catch is a steady state rather than a transient one, so a retrying
// matcher cannot pass through a window before it settles.

// https://github.com/ariakit/ariakit/issues/7028
test("forwarded undefined autoFocusOnShow keeps focus outside the hovercard", async () => {
  const hovercard = page.getByRole("dialog", { name: "Ariakit package" });
  await page.getByRole("link", { name: "@ariakit/react" }).hover();
  await expect.element(hovercard).toBeVisible();
  // The popover only auto focuses once it has been placed, and placement is
  // async, so wait for that with a retrying assertion instead of leaving it to
  // the fixed frame count below. `data-placing` is not public API, but it
  // mirrors the store state and is the only signal exposed to the DOM.
  await expect.element(hovercard).not.toHaveAttribute("data-placing");
  await flushFrames();
  await expect
    .element(page.getByRole("button", { name: "Star" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7028
test("forwarded undefined clickOnEnter keeps Enter inert on a native checkbox", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Subscribe" });
  await checkbox.click();
  await expect.element(checkbox).toHaveFocus();
  await expect.element(checkbox).toBeChecked();
  await userEvent.keyboard("{Enter}");
  await flushFrames();
  await expect.element(checkbox).toBeChecked();
});

// https://github.com/ariakit/ariakit/issues/7028
test("explicit clickOnEnter still overrides the computed default", async () => {
  const checkbox = page.getByRole("checkbox", { name: "Notify" });
  await checkbox.click();
  await expect.element(checkbox).toHaveFocus();
  await expect.element(checkbox).toBeChecked();
  await userEvent.keyboard("{Enter}");
  await expect.element(checkbox).not.toBeChecked();
});

// https://github.com/ariakit/ariakit/issues/7037
test("a composed hook preserves a later computed default", async () => {
  const combobox = page.getByRole("combobox", { name: "Direct hook" });
  await combobox.click();
  await userEvent.keyboard("a");
  const listbox = page.getByRole("listbox");
  await expect.element(listbox).toBeVisible();
  // Placement is the observable prerequisite for the auto-focus effect.
  await expect.element(listbox).not.toHaveAttribute("data-placing");
  // Focus must stay on the combobox, so no positive state can prove that the
  // auto-focus effect has had a chance to run after placement.
  await flushFrames();
  await expect.element(combobox).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7028
test("forwarded undefined focusable keeps the tab panel out of the tab order", async () => {
  await expect
    .element(page.getByRole("tabpanel", { name: "Links" }))
    .not.toHaveAttribute("tabindex");
});

// https://github.com/ariakit/ariakit/issues/7028
test("explicit autoFocusOnShow still overrides the computed default", async () => {
  await page.getByRole("link", { name: "@ariakit/docs" }).hover();
  await expect
    .element(page.getByRole("dialog", { name: "Ariakit docs" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Read" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7028
test("explicit focusable still overrides the computed default", async () => {
  await page.getByRole("tab", { name: "Text" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Text" }))
    .not.toHaveAttribute("tabindex");
});

// https://github.com/ariakit/ariakit/issues/7037
test("a dialog hook preserves its computed disabled state", async () => {
  await expect
    .element(page.getByRole("dialog", { name: "Hook dialog" }))
    .toHaveAttribute("aria-disabled", "true");
});

// https://github.com/ariakit/ariakit/issues/7037
test("a toolbar container hook preserves its computed disabled state", async () => {
  await expect
    .element(page.getByRole("group", { name: "Hook toolbar container" }))
    .toHaveAttribute("aria-disabled", "true");
});

// https://github.com/ariakit/ariakit/issues/7037
test("a form checkbox preserves its field name and external label", async () => {
  await expect
    .element(page.getByRole("checkbox", { name: "Newsletter" }))
    .toHaveAttribute("name", "newsletter");
});

// https://github.com/ariakit/ariakit/issues/7037
test("a composed form radio preserves its field name", async () => {
  await expect
    .element(page.getByRole("radio", { name: "Basic plan" }))
    .toHaveAttribute("name", "plan");
});

// https://github.com/ariakit/ariakit/issues/7028
test("a hook's own undefined sentinel still suppresses a later computed value", async () => {
  await expect
    .element(page.getByRole("checkbox", { name: "Accept terms" }))
    .not.toHaveAttribute("aria-labelledby");
});
