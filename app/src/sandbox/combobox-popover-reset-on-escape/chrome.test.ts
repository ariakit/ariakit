import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

const listbox = page.getByRole("listbox");

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3649285785
for (const label of ["Mounted", "Unmounted"]) {
  test(`restores the value from before the popover was shown (${label})`, async () => {
    const select = page.getByRole("combobox", { name: label });
    await select.click();
    await userEvent.keyboard("{ArrowDown}");

    await expect.element(select).toHaveTextContent("Banana");

    await userEvent.keyboard("{Escape}");

    await expect.element(select).toHaveTextContent("Apple");
  });
}

test("honors a resetOnEscape callback", async () => {
  const select = page.getByRole("combobox", { name: "Callback" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");

  await expect.element(select).toHaveTextContent("Banana");

  await userEvent.keyboard("{Escape}");

  await expect.element(select).toHaveTextContent("Banana");
});

test("still restores when hideOnEscape prevents the default", async () => {
  const select = page.getByRole("combobox", { name: "Prevented" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");

  await expect.element(select).toHaveTextContent("Banana");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Apple");
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3650306380
// https://github.com/ariakit/ariakit/issues/7623
test("runs reset once for one accepted Escape", async () => {
  const select = page.getByRole("combobox", { name: "Counted" });
  const counts = page.getByRole("status", { name: "Counted counts" });
  await select.click();
  await expect.element(counts).toHaveTextContent("reset:0 close:0 events:");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect
    .element(counts)
    .toHaveTextContent("reset:1 close:1 events:close,reset");
  await expect
    .element(page.getByRole("status", { name: "Counted hideOnEscape calls" }))
    .toHaveTextContent("1");
});

test("runs reset once for a controlled close request", async () => {
  const select = page.getByRole("combobox", { name: "Controlled counted" });
  const counts = page.getByRole("status", {
    name: "Controlled counted counts",
  });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Banana");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveTextContent("Apple");
  await expect.element(counts).toMatchTextContent(/^reset:1\b/);
});

// https://github.com/ariakit/ariakit/issues/7623
test("doesn't reset when onClose prevents the close", async () => {
  const select = page.getByRole("combobox", { name: "Vetoed" });
  const counts = page.getByRole("status", { name: "Vetoed counts" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Banana");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveTextContent("Banana");
  await expect
    .element(counts)
    .toHaveTextContent("reset:0 close:1 events:close");
  await expect
    .element(page.getByRole("status", { name: "Vetoed hideOnEscape calls" }))
    .toHaveTextContent("1");
});

test("preserves the original baseline after a prevented close", async () => {
  const select = page.getByRole("combobox", { name: "Vetoed once" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Banana");

  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveTextContent("Banana");
  await expect
    .element(page.getByRole("status", { name: "Vetoed once ready" }))
    .toHaveTextContent("ready");

  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Apple");
});

test("keeps tracking the baseline after a close is prevented before moving", async () => {
  const select = page.getByRole("combobox", { name: "Vetoed before move" });
  await select.click();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).toBeVisible();
  await expect
    .element(page.getByRole("status", { name: "Vetoed before move ready" }))
    .toHaveTextContent("ready");
  await page.getByRole("button", { name: "Set selection after veto" }).click();
  await expect.element(select).toHaveTextContent("Banana");
  select.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(select).toHaveTextContent("Grape");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Banana");
});

test("keeps tracking a synchronous selection update from a vetoing onClose", async () => {
  const select = page.getByRole("combobox", { name: "Vetoed with selection" });
  await select.click();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveTextContent("Banana");
  await expect
    .element(page.getByRole("status", { name: "Vetoed with selection ready" }))
    .toHaveTextContent("ready");
  select.element().focus();
  await userEvent.keyboard("{End}");
  await expect.element(select).toHaveTextContent("Grape");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Banana");
});

// https://github.com/ariakit/ariakit/issues/5695
test("resets after an unprevented controlled close request", async () => {
  const select = page.getByRole("combobox", { name: "Controlled open" });
  await select.click();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Banana");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).toBeVisible();
  await expect.element(select).toHaveTextContent("Apple");
});

// https://github.com/ariakit/ariakit/issues/7627
test("restores the value committed before an arrow key reopened the popover", async () => {
  const select = page.getByRole("combobox", { name: "Keyboard open" });
  select.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Banana");

  await userEvent.keyboard("{Enter}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveFocus();
  await expect.element(select).toHaveTextContent("Banana");

  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Grape");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Banana");
});

// https://github.com/ariakit/ariakit/issues/7627
test("restores a value set while closed after an arrow key opened the popover", async () => {
  const select = page.getByRole("combobox", { name: "Keyboard open" });
  await page
    .getByRole("button", { name: "Select Banana while closed" })
    .click();
  await expect.element(select).toHaveTextContent("Banana");

  select.element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Grape");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Banana");
});

// https://github.com/ariakit/ariakit/issues/7627
test("restores a value typed while closed after a click opened the popover", async () => {
  const select = page.getByRole("combobox", { name: "Keyboard open" });
  select.element().focus();
  await userEvent.keyboard("b");
  await expect.element(select).toHaveTextContent("Banana");
  await expect.element(listbox).not.toBeInTheDocument();

  await select.click();
  await expect.element(listbox).toBeVisible();
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(select).toHaveTextContent("Grape");

  await userEvent.keyboard("{Escape}");

  await expect.element(listbox).not.toBeInTheDocument();
  await expect.element(select).toHaveTextContent("Banana");
});

// https://github.com/ariakit/ariakit/issues/7627
for (const label of ["Selection in popup", "Selection in unmounted popup"]) {
  test(`tracks selection changes after an arrow key opened the popover (${label})`, async () => {
    const select = page.getByRole("combobox", { name: label });
    select.element().focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(listbox).toBeVisible();
    await page.getByRole("button", { name: "Select Banana in popup" }).click();
    await expect.element(select).toHaveTextContent("Banana");

    select.element().focus();
    await userEvent.keyboard("{End}");
    await expect.element(select).toHaveTextContent("Grape");

    await userEvent.keyboard("{Escape}");

    await expect.element(listbox).not.toBeInTheDocument();
    await expect.element(select).toHaveTextContent("Banana");
  });
}

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3650305278
test("doesn't render the popover when the selected value changes", async () => {
  const select = page.getByRole("combobox", { name: "Render counted" });
  const renderCount = page.getByRole("status", {
    name: "Render counted popover renders",
  });
  await select.click();
  // Opening can finish one-time focus and positioning work on the next frames.
  // Sample only after those unrelated renders have settled.
  await flushFrames();
  const countBeforeChange = renderCount.element().textContent;

  await page
    .getByRole("button", { name: "Set render counted selection" })
    .click();

  await expect.element(select).toHaveTextContent("Banana");
  await expect.element(renderCount).toHaveTextContent(countBeforeChange ?? "");
});

// https://github.com/ariakit/ariakit/pull/6832#discussion_r3650306657
test("doesn't steal focus after focus leaves the popover", async () => {
  const select = page.getByRole("combobox", { name: "Render counted" });
  const target = page.getByRole("button", { name: "External focus target" });
  await select.click();
  // Keep both focus changes in the same task so the queued restoration runs
  // only after focus has already moved out of the popover.
  listbox.element().focus();
  target.element().focus();

  await expect.element(target).toHaveFocus();
});

test("restores after the active item is cleared by hovering out", async () => {
  await page.getByRole("combobox", { name: "Mounted" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox", { name: "Mounted" }))
    .toHaveTextContent("Banana");
  await page.getByRole("option", { name: "Banana" }).hover();
  await userEvent.pointer({ coords: { x: 8, y: 8 } });
  await expect
    .element(page.getByRole("combobox", { name: "Mounted" }))
    .not.toHaveAttribute("aria-activedescendant");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("combobox", { name: "Mounted" }))
    .toHaveTextContent("Apple");
});

test("still restores when the descendant is out of the event path", async () => {
  await page.getByRole("combobox", { name: "Descendant" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox", { name: "Descendant" }))
    .toHaveTextContent("Banana");
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Descendant" }))
    .toHaveTextContent("Apple");
});

test("keeps the previewed value when clicking outside after a consumed Escape", async () => {
  await page.getByRole("combobox", { name: "Descendant" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox", { name: "Descendant" }))
    .toHaveTextContent("Banana");
  await page.getByRole("button", { name: "Handles escape" }).click();
  await userEvent.keyboard("{Escape}");
  await userEvent.pointer({ coords: { x: 8, y: 8 }, keys: "[MouseLeft]" });
  await expect.element(listbox).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Descendant" }))
    .toHaveTextContent("Banana");
});

test("keeps the previewed value when the popover is toggled closed after a consumed Escape", async () => {
  await page.getByRole("combobox", { name: "Descendant" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await page.getByRole("button", { name: "Handles escape" }).click();
  await userEvent.keyboard("{Escape}");
  await page.getByRole("combobox", { name: "Descendant" }).click();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Descendant" }))
    .toHaveTextContent("Banana");
});

test("reports nothing when a descendant keeps the popover open", async () => {
  await page.getByRole("combobox", { name: "Counted" }).click();
  await page.getByRole("button", { name: "Swallows escape" }).click();
  await userEvent.keyboard("{Escape}");
  await expect.element(listbox).toBeVisible();
  await expect
    .element(page.getByRole("status", { name: "Counted counts" }))
    .toHaveTextContent("reset:0 close:0 events:");
});

test("doesn't reuse a consumed Escape for a later close", async () => {
  await page.getByRole("combobox", { name: "Counted" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await page.getByRole("button", { name: "Swallows escape" }).click();
  await userEvent.keyboard("{Escape}");
  await page.getByRole("combobox", { name: "Counted" }).click();
  await expect.element(listbox).not.toBeInTheDocument();
  await expect
    .element(page.getByRole("combobox", { name: "Counted" }))
    .toHaveTextContent("Banana");
  await expect
    .element(page.getByRole("status", { name: "Counted counts" }))
    .toHaveTextContent("reset:0 close:1 events:close");
});

test("restores independently across open sessions", async () => {
  await page.getByRole("combobox", { name: "Counted" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("combobox", { name: "Counted" }))
    .toHaveTextContent("Apple");
  await page.getByRole("combobox", { name: "Counted" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("combobox", { name: "Counted" }))
    .toHaveTextContent("Apple");
  await expect
    .element(page.getByRole("status", { name: "Counted counts" }))
    .toHaveTextContent("reset:2 close:2 events:close,reset,close,reset");
});

test("tracks selection changes before the first move", async () => {
  await page.getByRole("combobox", { name: "Render counted" }).click();
  await page
    .getByRole("button", { name: "Set render counted selection" })
    .click();
  await expect
    .element(page.getByRole("combobox", { name: "Render counted" }))
    .toHaveTextContent("Banana");
  page.getByRole("combobox", { name: "Render counted" }).element().focus();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox", { name: "Render counted" }))
    .toHaveTextContent("Banana");
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox", { name: "Render counted" }))
    .toHaveTextContent("Grape");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("combobox", { name: "Render counted" }))
    .toHaveTextContent("Banana");
});

test("doesn't re-arm selection capture when moves reset while open", async () => {
  await page.getByRole("combobox", { name: "Render counted" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox", { name: "Render counted" }))
    .toHaveTextContent("Banana");
  await page
    .getByRole("button", { name: "Reset render counted moves" })
    .click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox", { name: "Render counted" }))
    .toHaveTextContent("Grape");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("combobox", { name: "Render counted" }))
    .toHaveTextContent("Apple");
});

test("captures the baseline when an already-open store replaces the store", async () => {
  await page.getByRole("combobox", { name: "Store replacement" }).click();
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(page.getByRole("combobox", { name: "Store replacement" }))
    .toHaveTextContent("Banana");
  await page.getByRole("button", { name: "Replace open store" }).click();
  await expect.element(listbox).toBeVisible();
  page.getByRole("combobox", { name: "Store replacement" }).element().focus();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("combobox", { name: "Store replacement" }))
    .toHaveTextContent("Grape");
  await userEvent.keyboard("{Escape}");
  await expect
    .element(page.getByRole("combobox", { name: "Store replacement" }))
    .toHaveTextContent("Banana");
});
