import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

function createTransition(duration = 100) {
  const then = performance.now();
  return () => performance.now() - then < duration;
}

for (const label of ["Favorite fruit", "Store favorite fruit"]) {
  describe(label, () => {
    test("preserves selection across animated show and hide", async () => {
      const select = page.getByRole("combobox", { name: label });
      const listbox = page.getByRole("listbox", { name: label });
      await expect.element(listbox).toHaveLength(0);

      await select.click();
      await expect.element(listbox).toBeVisible();
      await expect.element(select).toHaveFocus();
      await expect
        .element(page.getByRole("option", { name: "Apple" }))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(page.getByRole("option", { name: "Apple" }))
        .toHaveAttribute("data-active-item");

      const isLeaving = createTransition();
      await userEvent.keyboard("{Escape}");
      await expect.element(select).toHaveFocus();
      if (isLeaving()) {
        await expect.element(listbox).toBeVisible();
      }
      await expect.element(listbox).toHaveLength(0);

      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByRole("option", { name: "Apple" }))
        .toHaveAttribute("data-active-item");
      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: "Banana" }))
        .toHaveAttribute("data-active-item");
      await userEvent.keyboard("{Enter}");
      await expect.element(listbox).toHaveLength(0);

      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByRole("option", { name: "Banana" }))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(page.getByRole("option", { name: "Banana" }))
        .toHaveAttribute("data-active-item");
    });

    // https://github.com/ariakit/ariakit/pull/6832
    test("does not scroll or misplace the first popover mount", async () => {
      const select = page.getByRole("combobox", { name: label });
      const listbox = page.getByRole("listbox", { name: label });
      select.element().focus();
      window.scrollTo({ top: 100 });
      const selectBox = select.element().getBoundingClientRect();

      await userEvent.keyboard("{Enter}");

      await expect.element(listbox).toBeVisible();
      const listboxBox = listbox.element().getBoundingClientRect();
      expect(Math.abs(listboxBox.x - selectBox.x)).toBeLessThan(10);
      expect(listboxBox.y).toBeGreaterThan(selectBox.y);
      expect(window.scrollY).toBe(100);
    });

    // https://github.com/ariakit/ariakit/issues/1684
    test("closes when pressing outside the popover", async () => {
      await page.getByRole("combobox", { name: label }).click();
      await userEvent.pointer({ coords: { x: 1, y: 1 }, keys: "[MouseLeft]" });
      await expect
        .element(page.getByRole("listbox", { name: label }))
        .toHaveLength(0);
    });
  });
}

const searchableSelect = page.getByRole("combobox", {
  name: "Searchable fruit",
  exact: true,
});
const search = page.getByRole("combobox", { name: "Search fruits" });

/** Returns the options that each frame shows until the popover is gone. */
function trackOptionsUntilHidden() {
  const popover = page.getByRole("dialog", { name: "Fruits" }).element();
  return new Promise<string[]>((resolve) => {
    const frames: string[] = [];
    const readFrame = () => {
      if (getComputedStyle(popover).display === "none") {
        resolve(frames);
        return;
      }
      const options = popover.querySelectorAll("[role=option]");
      frames.push(Array.from(options, (item) => item.textContent).join(", "));
      requestAnimationFrame(readFrame);
    };
    readFrame();
  });
}

for (const action of ["Enter", "click"] as const) {
  test(`keeps the matches while the popover closes after ${action}`, async () => {
    await searchableSelect.click();
    await userEvent.keyboard("ban");
    const option = page.getByRole("option");
    await expect.element(option).toHaveLength(1);
    await expect.element(option).toHaveAttribute("data-active-item");
    const closing = trackOptionsUntilHidden();
    if (action === "Enter") {
      await userEvent.keyboard("{Enter}");
    } else {
      await option.click();
    }
    const frames = await closing;
    expect(frames.length).toBeGreaterThan(2);
    expect(new Set(frames)).toEqual(new Set(["Banana"]));
    await expect.element(searchableSelect).toMatchTextContent("Banana");
    // The next search starts with an empty text.
    await searchableSelect.click();
    await expect.element(search).toHaveValue("");
    await expect.element(option).toHaveLength(4);
  });
}

test("starts a new search when the popover opens again while it closes", async () => {
  await searchableSelect.click();
  await userEvent.keyboard("ban");
  await expect.element(page.getByRole("option")).toHaveLength(1);
  await userEvent.keyboard("{Enter}");
  await expect.element(searchableSelect).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.element(search).toHaveValue("");
  await expect.element(page.getByRole("option")).toHaveLength(4);
});

test("lets people type right after they select in an input outside the popover", async () => {
  const input = page.getByRole("combobox", { name: "Add a fruit" });
  await input.click();
  await userEvent.keyboard("ban");
  await expect
    .element(page.getByRole("option", { name: "Banana" }))
    .toHaveAttribute("data-active-item");
  await userEvent.keyboard("{Enter}gra");
  await expect.element(input).toHaveValue("gra");
  await expect
    .element(page.getByRole("status", { name: "Last fruit" }))
    .toHaveTextContent("Banana");
});

for (const label of ["Plain fruit", "Fading fruit", "Open fruit"]) {
  test(`keeps the input value that the app sets for a new selection of ${label}`, async () => {
    const select = page.getByRole("combobox", { name: label, exact: true });
    const input = page.getByRole("combobox", { name: `Search ${label}` });
    await select.click();
    await userEvent.keyboard("gra");
    await expect
      .element(page.getByRole("option", { name: "Grape" }))
      .toHaveAttribute("data-active-item");
    await userEvent.keyboard("{Enter}");
    await expect.element(select).toMatchTextContent("Grape");
    if (label !== "Open fruit") {
      await expect
        .element(page.getByRole("dialog", { name: `${label} options` }))
        .not.toBeInTheDocument();
      await select.click();
    }
    await expect.element(input).toHaveValue("an");
    // A later reset must not take it away. No state tells that none is left.
    await flushFrames();
    await expect.element(input).toHaveValue("an");
  });
}
