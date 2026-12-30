import { expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/issues/6858
test("does not lose the opening selection to immediate pointer movement", async () => {
  const select = page.getByRole("combobox", { name: "Pointer race" });
  const selected = page.getByRole("option", { name: "Item 24" });
  const listbox = page.getByRole("listbox", { name: "Pointer race options" });
  const activeItem = listbox.getByCss("[data-active-item]");

  const selectBox = select.element().getBoundingClientRect();

  const selectX = selectBox.x + selectBox.width / 2;
  const selectY = selectBox.y + selectBox.height / 2;
  const listX = selectX;
  const listY = selectBox.y + selectBox.height + 12;

  // The fixed path presents the selection before pointer entry. The broken path
  // lets this hover retarget the pending scroll, leaving it offscreen.
  await userEvent.pointer({ coords: { x: selectX, y: selectY } });
  await userEvent.pointer("[MouseLeft>]");
  await userEvent.pointer("[/MouseLeft]");
  await userEvent.pointer({ coords: { x: listX, y: listY } });

  await expect.element(activeItem).toHaveLength(1);
  await expect.element(activeItem).not.toHaveTextContent("Item 24");
  await expect.element(selected).toBeInViewport();
});

// Hold the registration timeout while the browser can still paint and scroll.
function pauseRegistration() {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
}

// https://github.com/ariakit/ariakit/issues/6858
// https://github.com/ariakit/ariakit/issues/8005
test("presents the selection when its item registers late", async () => {
  const select = page.getByRole("combobox", { name: "Late items" });
  pauseRegistration();
  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");

  const selected = page.getByRole("option", { name: "Item 24" });
  await expect.element(selected).toHaveLength(0);
  await vi.advanceTimersByTimeAsync(750);
  await expect.element(selected).toBeVisible();
  await expect.element(selected).toHaveAttribute("data-active-item");
  await expect.element(selected).toBeInViewport();
});

// The counterpart of the test above: the selection is only allowed to claim the
// list while the user has not moved yet.
// https://github.com/ariakit/ariakit/pull/6832
// https://github.com/ariakit/ariakit/issues/8005
test("keeps the keyboard position when the selection registers late", async () => {
  const select = page.getByRole("combobox", { name: "Late items" });
  const listbox = page.getByRole("listbox", { name: "Late items options" });
  const activeItem = listbox.getByCss("[data-active-item]");
  const selected = page.getByRole("option", { name: "Item 24" });
  pauseRegistration();
  await select.click();
  await expect.element(select).toHaveAttribute("aria-expanded", "true");

  // Moving before the selection registers hands the list to the user.
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(activeItem).toHaveTextContent("Item 1");
  await expect.element(selected).toHaveLength(0);

  await vi.advanceTimersByTimeAsync(750);
  await expect.element(selected).toBeVisible();
  // A scroll would land on the frame after the next paint, so wait one frame
  // past that checkpoint instead of reading the position while it is still
  // pending.
  await flushFrames(3);

  await expect.element(activeItem).toHaveTextContent("Item 1");
  await expect.element(selected).not.toHaveAttribute("data-active-item");
  await expect.element(selected).not.toBeInViewport();
  expect(listbox.element().scrollTop).toBe(0);
});

// ArrowUp opens the select through the same keyup-scheduled show as ArrowDown,
// so one key covers the page scroll.
test("ArrowDown opens the searchable select without scrolling the page", async () => {
  page
    .getByRole("combobox", { name: "Searchable favorite fruit" })
    .element()
    .focus();
  window.scrollTo({ top: 100 });
  await userEvent.keyboard("{ArrowDown}");
  await expect
    .element(
      page.getByRole("dialog", { name: "Searchable favorite fruit options" }),
    )
    .toBeVisible();
  expect(window.scrollY).toBe(100);
});

test("moves grouped options into view and restores the selection on reopen", async () => {
  const select = page.getByRole("combobox", { name: "Grouped favorite food" });
  const listbox = page.getByRole("listbox", { name: "Grouped favorite food" });
  await select.click();
  for (let index = 0; index < 7; index += 1) {
    await userEvent.keyboard("{ArrowDown}");
  }
  await expect
    .element(page.getByRole("option", { name: "Water" }))
    .toBeInViewport();

  await userEvent.keyboard("cc");
  await expect
    .element(page.getByRole("option", { name: "Chips" }))
    .toBeInViewport();
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("option", { name: "Chips" }))
    .toBeInViewport();

  listbox.element().scrollTo({ top: 0 });
  await userEvent.keyboard("{Escape}");
  await userEvent.keyboard("{Enter}");
  await expect
    .element(page.getByRole("option", { name: "Chips" }))
    .toBeInViewport();
});

test("opens the grouped select without scrolling the page", async () => {
  await page.viewport(800, 600);

  document.body.style.paddingTop = "250px";
  onTestFinished(() => {
    document.body.style.paddingTop = "";
  });
  const select = page.getByRole("combobox", { name: "Grouped favorite food" });
  await select.click();
  await expect
    .element(page.getByRole("listbox", { name: "Grouped favorite food" }))
    .toBeVisible();
  expect(window.scrollY).toBe(0);
  await userEvent.keyboard("{Escape}");
  window.scrollTo({ top: 350 });
  await select.click();
  await expect
    .element(page.getByRole("listbox", { name: "Grouped favorite food" }))
    .toBeVisible();
  expect(window.scrollY).toBe(350);
});
