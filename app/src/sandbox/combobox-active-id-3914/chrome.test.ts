import { expect, onTestFinished, test } from "vitest";
import type { Locator } from "vitest/browser";
import { page, userEvent } from "vitest/browser";

interface ActiveItemFrame {
  first: string | null;
  active: string | null;
}

// Record each frame to catch the render between filtering and auto-selection.
async function expectNoStaleFrames(listbox: Locator, activeCountry: Locator) {
  const element = listbox.element();
  const frames: ActiveItemFrame[] = [];
  let frame: number;
  const sample = () => {
    const first = element.querySelector<HTMLElement>('[role="option"]');
    const active = element.querySelector<HTMLElement>(
      '[role="option"][data-active-item]',
    );
    frames.push({
      first: first?.textContent ?? null,
      active: active?.textContent ?? null,
    });
    frame = requestAnimationFrame(sample);
  };
  frame = requestAnimationFrame(sample);
  onTestFinished(() => cancelAnimationFrame(frame));
  const options = listbox.getByRole("option");

  for (let i = 0; i < 3; i += 1) {
    await userEvent.keyboard("n");
    await expect.element(options.first()).toHaveTextContent("Andorra");
    await expect.element(activeCountry).toHaveTextContent("Andorra");
    // Let the frame recorder see each result. The next keystroke can otherwise
    // replace it before the browser paints.
    await new Promise(requestAnimationFrame);

    await userEvent.keyboard("{Backspace}");
    await expect.element(options.first()).toHaveTextContent("Afghanistan");
    await expect.element(activeCountry).toHaveTextContent("Afghanistan");
    await new Promise(requestAnimationFrame);
  }

  cancelAnimationFrame(frame);

  // The recorder must have seen both sets of results.
  expect(frames.map((frame) => frame.first)).toContain("Andorra");
  expect(frames.map((frame) => frame.first)).toContain("Afghanistan");

  // With `autoSelect`, the first option is always the highlighted one, so any
  // frame that highlights another option, or none, is the reported flicker.
  const staleFrames = frames.filter(
    (frame) => frame.first !== null && frame.active !== frame.first,
  );
  expect(staleFrames).toEqual([]);
}

// https://github.com/ariakit/ariakit/issues/3914
//
// With a controlled `activeId`, the filtered list and the highlighted item used
// to reach the screen in different frames: the list committed first, and the
// auto-selected id only followed once the passive registration and auto-select
// effects had run. The user saw the new first option while the previously
// active option was still highlighted.
//
// A retrying assertion cannot observe this, because it only sees the settled
// state. The frame ledger samples the DOM on every animation frame, which is
// the boundary the flicker crosses.
test("never paints the filtered list with the previously active item", async () => {
  const listbox = page.getByRole("listbox", { name: "Country" });
  const options = listbox.getByRole("option");
  const activeCountry = page.getByRole("status", { name: "Active country" });

  await page.getByRole("combobox", { name: "Country" }).click();
  await userEvent.keyboard("a");
  await expect.element(options.first()).toHaveTextContent("Afghanistan");
  await expect.element(activeCountry).toHaveTextContent("Afghanistan");

  await expectNoStaleFrames(listbox, activeCountry);
});

// https://github.com/ariakit/ariakit/issues/3914
//
// Same contract for the composition in the bug report: a virtualized select
// with combobox. The virtualizer mounts items from its own layout effect, so it
// registers items in a different order than the plain list above.
test("never paints the filtered virtualized list with the previously active item", async () => {
  const listbox = page.getByRole("listbox", { name: "Virtualized country" });
  const options = listbox.getByRole("option");
  const activeCountry = page.getByRole("status", {
    name: "Active virtualized country",
  });
  const input = page.getByRole("combobox", {
    name: "Search virtualized countries",
  });

  await page.getByRole("combobox", { name: "Virtualized country" }).click();
  await expect.element(input).toHaveFocus();

  await userEvent.keyboard("a");
  await expect.element(options.first()).toHaveTextContent("Afghanistan");
  await expect.element(activeCountry).toHaveTextContent("Afghanistan");

  // The list is virtualized, so it renders more than a couple of items but far
  // fewer than the matches.
  const rendered = options.length;
  expect(rendered).toBeGreaterThan(2);
  expect(rendered).toBeLessThan(50);

  await expectNoStaleFrames(listbox, activeCountry);
});
