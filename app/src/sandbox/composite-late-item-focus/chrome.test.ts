import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/pull/6832
test("does not refocus a late item after focus leaves the composite", async () => {
  page.getByRole("button", { name: "First" }).element().focus();
  await userEvent.keyboard("{ArrowDown}");

  const mount = page.getByRole("button", { name: "Mount late items" });
  await mount.click();

  await expect.element(mount).toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Late" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/6986
test("does not refocus a late item after focus leaves a virtual focus composite", async () => {
  const composite = page.getByRole("listbox", { name: "Virtual actions" });
  composite.element().focus();
  await expect.element(composite).toHaveFocus();

  const mount = page.getByRole("button", { name: "Mount virtual late item" });
  await mount.click();

  await expect
    .element(page.getByRole("option", { name: "Virtual late item" }))
    .toBeVisible();
  await expect.element(mount).toHaveFocus();
  await expect
    .element(page.getByRole("listbox", { name: "Virtual actions" }))
    .not.toHaveFocus();
});

test("only focuses the latest item after rapid unresolved moves", async () => {
  page.getByRole("button", { name: "First" }).element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{ArrowDown}");

  // Mount without moving focus out of the composite so the pending retry can
  // still focus the latest unresolved item.
  const button = page
    .getByRole("button", { name: "Mount late items" })
    .element();
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error("Expected a button");
  }
  button.click();

  await expect
    .element(page.getByRole("button", { name: "Late" }))
    .not.toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Later" }))
    .toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7378
test("does not redirect a pending item move to the composite", async () => {
  await page.getByRole("button", { name: "Focus unavailable action" }).click();
  await page.getByRole("button", { name: "Target pending toolbar" }).click();
  await page.getByRole("button", { name: "Hide pending toolbar" }).click();
  await page.getByRole("button", { name: "Show pending toolbar" }).click();

  await expect
    .element(page.getByRole("button", { name: "Hide pending toolbar" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("toolbar", { name: "Pending actions" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7378
test("does not redirect a pending composite move to an item", async () => {
  await page.getByRole("button", { name: "Hide pending toolbar" }).click();
  await page.getByRole("button", { name: "Focus pending toolbar" }).click();
  await page.getByRole("button", { name: "Target bold action" }).click();
  await page.getByRole("button", { name: "Show pending toolbar" }).click();

  await expect
    .element(page.getByRole("button", { name: "Hide pending toolbar" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Bold action" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7378
test("does not replay a pending composite move after the active id cycles", async () => {
  await page.getByRole("button", { name: "Hide pending toolbar" }).click();
  await page.getByRole("button", { name: "Focus pending toolbar" }).click();
  await page.getByRole("button", { name: "Target bold action" }).click();
  await page.getByRole("button", { name: "Target pending toolbar" }).click();
  await page.getByRole("button", { name: "Show pending toolbar" }).click();

  await expect
    .element(page.getByRole("button", { name: "Hide pending toolbar" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("toolbar", { name: "Pending actions" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7378
test("does not replay a pending item move after the active id cycles", async () => {
  await page.getByRole("button", { name: "Hide pending toolbar" }).click();
  await page.getByRole("button", { name: "Focus pending bold action" }).click();
  await page.getByRole("button", { name: "Target pending toolbar" }).click();
  await page.getByRole("button", { name: "Target bold action" }).click();
  await page.getByRole("button", { name: "Show pending toolbar" }).click();

  await expect
    .element(page.getByRole("button", { name: "Hide pending toolbar" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Bold action" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7378
test("does not redirect an item move before the first composite mount", async () => {
  await page
    .getByRole("button", { name: "Queue initial unavailable action" })
    .click();
  await page
    .getByRole("button", { name: "Show initially hidden toolbar" })
    .click();

  await expect
    .element(
      page.getByRole("button", { name: "Show initially hidden toolbar" }),
    )
    .toHaveFocus();
  await expect
    .element(page.getByRole("toolbar", { name: "Initially hidden actions" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7378
test("does not redirect a composite move before the first composite mount", async () => {
  await page.getByRole("button", { name: "Queue initial toolbar" }).click();
  await page
    .getByRole("button", { name: "Show initially hidden toolbar" })
    .click();

  await expect
    .element(
      page.getByRole("button", { name: "Show initially hidden toolbar" }),
    )
    .toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Initial bold action" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/7378
test("does not redirect a derived composite move before the first mount", async () => {
  await page.getByRole("button", { name: "Queue initial tab list" }).click();
  await page
    .getByRole("button", { name: "Show initially hidden tab list" })
    .click();

  await expect
    .element(
      page.getByRole("button", { name: "Show initially hidden tab list" }),
    )
    .toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Initial tab" }))
    .not.toHaveFocus();
});

// https://github.com/ariakit/ariakit/pull/6832
test("does not present an unresolved generic item", async () => {
  const composite = page.getByRole("listbox", { name: "Scroll actions" });
  composite.element().focus();
  const mount = page.getByRole("button", { name: "Mount late scroll item" });
  await mount.click();
  await expect.element(mount).toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "Late scroll item" }))
    .toBeVisible();
  // A stale request would scroll the list when the item registers on the next
  // frame.
  await flushFrames();

  expect(composite.element().scrollTop).toBe(0);
});

// https://github.com/ariakit/ariakit/pull/6832
test("presents a rendered generic autofocus item", async () => {
  const composite = page.getByRole("listbox", {
    name: "Autofocus scroll actions",
  });
  page.getByRole("button", { name: "Mount late items" }).element().focus();
  composite.element().scrollTop = 0;
  expect(composite.element().scrollTop).toBe(0);

  composite.element().focus();

  await expect
    .element(page.getByRole("option", { name: "Autofocus scroll item" }))
    .toHaveAttribute("data-active-item");
  await expect.poll(() => composite.element().scrollTop).toBeGreaterThan(0);
  await expect.element(composite).toHaveFocus();
});
