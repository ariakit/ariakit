import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import {
  expectFocusVisible,
  getBox,
} from "#app/test-utils/browser/ariakit-ui.ts";

function getSection(name: string) {
  return page.getByRole("article", { name, exact: true });
}

function getOverflow(area: Locator) {
  const element = area.element();
  return element.scrollHeight - element.clientHeight;
}

async function pressEmptySpace(area: Locator) {
  // The corner of the padding holds no content and no scrollbar.
  await area.click({ position: { x: 3, y: 3 } });
}

async function expectNextStop(from: Locator, to: Locator) {
  from.element().focus();
  await userEvent.tab();
  await expect.element(to).toHaveFocus();
}

test("is a named tab stop only while text overflows", async () => {
  const section = getSection("Changing content");
  const before = section.getByRole("button", { name: "Before the area" });
  const area = section.getByRole("group", { name: "Changing notes" });
  await expect.element(area).toHaveAttribute("tabindex", "0");
  await expectNextStop(before, area);
  await expectFocusVisible(area);

  // Without a role, the area can't have a name either.
  await section.getByRole("button", { name: "Show one note" }).click();
  await expect.element(area).not.toBeInTheDocument();
  await expect
    .element(section.getByCss("[aria-label='Changing notes']"))
    .not.toBeInTheDocument();
  const showAll = section.getByRole("button", { name: "Show all notes" });
  await expectNextStop(before, showAll);

  await showAll.click();
  await expect.element(area).toBeVisible();
  await expectNextStop(before, area);
});

test("leaves the tab order while a link inside is a tab stop", async () => {
  const section = getSection("Changing content");
  const before = section.getByRole("button", { name: "Before the area" });
  const area = section.getByRole("group", { name: "Changing notes" });
  await expect.element(area).toBeVisible();
  await section.getByRole("button", { name: "Add a link" }).click();
  await expect.element(area).not.toBeInTheDocument();
  // Firefox adds a tab stop to an area that overflows, before the link.
  await expectNextStop(
    before,
    section.getByRole("link", { name: "Open the archive" }),
  );

  // Only a class changes here.
  await section
    .getByRole("button", { name: "Make the link invisible" })
    .click();
  await expect.element(area).toBeVisible();
  await expectNextStop(before, area);
});

test("scrolls with the keyboard", async () => {
  const section = getSection("Changing content");
  const area = section.getByRole("group", { name: "Changing notes" });
  await expect.element(area).toBeVisible();
  await expectNextStop(
    section.getByRole("button", { name: "Before the area" }),
    area,
  );
  await userEvent.keyboard("{PageDown}");
  await expect.poll(() => area.element().scrollTop).toBeGreaterThan(20);
});

test("does not take focus from a press while a link inside is a tab stop", async () => {
  const section = getSection("Changing content");
  await section.getByRole("button", { name: "Add a link" }).click();
  const area = section.getByCss("[data-scroller-overflow]");
  await expect.element(area).toHaveAttribute("tabindex", "-1");
  await pressEmptySpace(area);
  await expect.element(area).not.toHaveFocus();
  await section.getByText("The search index was rebuilt.").click();
  await expect.element(area).not.toHaveFocus();
  // The press takes the attribute away only while the browser moves focus.
  await expect.element(area).toHaveAttribute("tabindex", "-1");
});

test("keeps focus when its content stops overflowing", async () => {
  const section = getSection("Content that shrinks");
  const area = section.getByRole("group", { name: "Notes that a key filters" });
  await expect.element(area).toBeVisible();
  area.element().focus();
  await userEvent.keyboard("f");
  await expect.poll(() => getOverflow(area)).toBe(0);
  // The area measures in the next frame.
  await flushFrames();
  await expect.element(area).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(section.getByRole("button", { name: "After the area" }))
    .toHaveFocus();
  await expect.element(area).not.toBeInTheDocument();
});

test("is a tab stop once a hidden area shows", async () => {
  const section = getSection("Hidden at first");
  const button = section.getByRole("button", { name: "Release notes" });
  await button.click();
  await expect
    .element(section.getByRole("group", { name: "Release notes" }))
    .toBeVisible();
  button.element().focus();
  await userEvent.tab();
  await expect
    .element(section.getByRole("group", { name: "Release notes" }))
    .toHaveFocus();
});

test.each([
  ["Read the terms", "Terms", "Terms"],
  ["Read the policy", "Policy", "Policy"],
  ["Read the credits", "Credits", "Credits list"],
])("%s: focuses the text of a dialog that opens", async (label, name, area) => {
  await page.getByRole("button", { name: label }).click();
  const dialog = page.getByRole("dialog", { name });
  await expect.element(dialog).toBeVisible();
  await expect.element(dialog.getByRole("group", { name: area })).toHaveFocus();
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("button", { name: label })).toHaveFocus();
});

test("names the text of a popover after the popover", async () => {
  await page.getByRole("button", { name: "Read the summary" }).click();
  const dialog = page.getByRole("dialog", { name: "Summary" });
  await expect
    .element(dialog.getByRole("group", { name: "Summary" }))
    .toHaveAttribute("tabindex", "0");
});

function getFade(area: Locator, start: string, end: string) {
  const style = getComputedStyle(area.element());
  return [style.getPropertyValue(start), style.getPropertyValue(end)].map(
    Number,
  );
}

test("fades only the edges that hide content", async () => {
  const section = getSection("Fades");
  const area = section.getByRole("group", { name: "Fading notes" });
  await expect.element(area).toBeVisible();
  const getProgress = () =>
    getFade(area, "--scroller-top", "--scroller-bottom");
  const element = area.element();
  await expect.poll(getProgress).toEqual([0, 1]);
  element.scrollTop = 60;
  await expect.poll(getProgress).toEqual([1, 1]);
  element.scrollTop = element.scrollHeight;
  await expect.poll(getProgress).toEqual([1, 0]);

  for (const name of ["Fading line", "Fading line from the right"]) {
    const line = section.getByRole("group", { name, exact: true });
    const getLine = () => getFade(line, "--scroller-start", "--scroller-end");
    const direction = name === "Fading line" ? 1 : -1;
    await expect.poll(getLine).toEqual([0, 1]);
    line.element().scrollLeft = direction * 100;
    await expect.poll(getLine).toEqual([1, 1]);
    line.element().scrollLeft = direction * line.element().scrollWidth;
    await expect.poll(getLine).toEqual([1, 0]);
  }
});

test("turns the fade off while the area has keyboard focus", async () => {
  const area = getSection("Fades").getByRole("group", { name: "Fading notes" });
  await expect.element(area).toBeVisible();
  const getMask = () => getComputedStyle(area.element()).maskImage;
  expect(getMask()).toContain("gradient");
  area.element().focus();
  await userEvent.tab({ shift: true });
  await userEvent.tab();
  await expectFocusVisible(area);
  expect(getMask()).toBe("none");
});

test("contains its overscroll only while it overflows", async () => {
  const section = getSection("Changing content");
  const area = section.getByCss("[data-scroller-overflow]");
  const getOverscroll = () => {
    const style = getComputedStyle(area.element());
    return `${style.overscrollBehaviorX} ${style.overscrollBehaviorY}`;
  };
  await expect.poll(getOverscroll).toBe("auto contain");
  await section.getByRole("button", { name: "Show one note" }).click();
  await expect.poll(getOverscroll).toBe("auto auto");
});

function getDistance(log: Locator) {
  const element = log.element();
  return Math.round(
    Math.max(
      element.scrollHeight - element.clientHeight - element.scrollTop,
      element.scrollWidth - element.clientWidth - element.scrollLeft,
    ),
  );
}

test.each(["Messages", "Timeline"])(
  "%s: stays at the end while entries arrive and grow",
  async (name) => {
    const section = getSection(name);
    const log = section.getByRole("log", { name });
    await expect.element(log).toHaveAttribute("data-at-end");
    await expect.poll(() => getDistance(log)).toBe(0);
    await section.getByRole("button", { name: "Add an entry" }).click();
    await expect.element(log.getByText("Entry 7 arrived.")).toBeInViewport();
    await expect.poll(() => getDistance(log)).toBe(0);
    await section.getByRole("button", { name: "Grow the last entry" }).click();
    await expect.element(log.getByText(/^Entry 7 arrived\. The/)).toBeVisible();
    await expect.poll(() => getDistance(log)).toBe(0);
    await expect.element(log).toHaveAttribute("data-at-end");
  },
);

test("stays at the end when the area resizes or hides", async () => {
  const section = getSection("Messages");
  const log = section.getByRole("log");
  await expect.poll(() => getDistance(log)).toBe(0);
  const { height } = getBox(log);
  await section.getByRole("button", { name: "Resize the log" }).click();
  await expect.poll(() => getBox(log).height).toBeGreaterThan(height);
  await section.getByRole("button", { name: "Resize the log" }).click();
  await expect.poll(() => getBox(log).height).toBe(height);
  await expect.poll(() => getDistance(log)).toBe(0);
  await section.getByRole("button", { name: "Hide the log" }).click();
  await expect.element(log).not.toBeInTheDocument();
  await section.getByRole("button", { name: "Show the log" }).click();
  await expect.element(log).toBeVisible();
  await expect.poll(() => getDistance(log)).toBe(0);
});

test("lets go when the person scrolls away and follows again at the end", async () => {
  const section = getSection("Messages");
  const log = section.getByRole("log");
  const add = section.getByRole("button", { name: "Add an entry" });
  await expect.poll(() => getDistance(log)).toBe(0);
  await expect
    .element(section.getByText("Newer entries below"))
    .not.toBeVisible();
  log.element().focus();
  await userEvent.keyboard("{PageUp}");
  await expect.element(log).not.toHaveAttribute("data-at-end");
  await expect.element(section.getByText("Newer entries below")).toBeVisible();
  // The browser animates the key press, so wait until the area rests.
  let last = Number.NaN;
  await expect
    .poll(() => {
      const previous = last;
      last = log.element().scrollTop;
      return previous === last;
    })
    .toBe(true);
  await add.click();
  await expect.element(log.getByText("Entry 7 arrived.")).toBeInTheDocument();
  await flushFrames();
  expect(log.element().scrollTop).toBe(last);

  log.element().scrollTop = log.element().scrollHeight;
  await expect.element(log).toHaveAttribute("data-at-end");
  await add.click();
  await expect.element(log.getByText("Entry 8 arrived.")).toBeInViewport();
  await expect.poll(() => getDistance(log)).toBe(0);
});

test("stays at the end when each new entry replaces the oldest one", async () => {
  const section = getSection("Messages");
  const log = section.getByRole("log");
  await expect.poll(() => getDistance(log)).toBe(0);
  for (let i = 0; i < 3; i++) {
    await section
      .getByRole("button", { name: "Replace the oldest entry" })
      .click();
    // The browser keeps the visible lines in place in the next frames.
    await flushFrames();
  }
  await expect.poll(() => getDistance(log)).toBe(0);
  await expect.element(log).toHaveAttribute("data-at-end");
});

test("stays at the end when a picture in a new entry loads", async () => {
  const section = getSection("Messages");
  const log = section.getByRole("log");
  await expect.poll(() => getDistance(log)).toBe(0);
  for (let i = 1; i <= 3; i++) {
    await section.getByRole("button", { name: "Add a picture" }).click();
    const picture = log.getByRole("img", { name: "Chart" }).last();
    await expect.poll(() => getBox(picture).height).toBe(160);
    // The scroll event and the resize callback come in the next frames.
    await flushFrames();
    await expect.poll(() => getDistance(log)).toBe(0);
  }
  await expect.element(log).toHaveAttribute("data-at-end");
});

test("follows again when a hidden log shows with content that fits", async () => {
  const section = getSection("Messages");
  const log = section.getByRole("log");
  await expect.poll(() => getDistance(log)).toBe(0);
  log.element().scrollTop = 0;
  await expect.element(log).not.toHaveAttribute("data-at-end");
  await section.getByRole("button", { name: "Hide the log" }).click();
  await section.getByRole("button", { name: "Clear the log" }).click();
  await section.getByRole("button", { name: "Show the log" }).click();
  await expect.element(log).toHaveAttribute("data-at-end");
});

test.each([false, true])(
  "lets go when the person scrolls away slowly, streaming: %s",
  async (streaming) => {
    const section = getSection("Messages");
    const log = section.getByRole("log");
    await expect.poll(() => getDistance(log)).toBe(0);
    if (streaming) {
      await section.getByRole("button", { name: "Stream words" }).click();
      await expect.element(log.getByText(/word word word/)).toBeInTheDocument();
    }
    // The stream moves the end between steps, so it needs larger ones.
    const step = streaming ? 2 : 1;
    for (let i = 0; i < 20; i++) {
      log.element().scrollTop -= step;
      // Each step sends its own scroll event, as a slow gesture does.
      await flushFrames(1);
    }
    await expect.element(log).not.toHaveAttribute("data-at-end");
    const { scrollTop } = log.element();
    // More words can arrive in the next frames.
    await flushFrames(4);
    expect(log.element().scrollTop).toBe(scrollTop);
  },
);

test("adds no tab stop when content changes behind a modal dialog", async () => {
  const section = getSection("Behind a dialog");
  const area = section.getByCss("[data-scroller-overflow]");
  await expect.element(area).toHaveAttribute("tabindex", "-1");
  const button = section.getByRole("button", { name: "Sync the notes" });
  await button.click();
  const dialog = page.getByRole("dialog", { name: "Sync" });
  await dialog.getByRole("button", { name: "Load a note" }).click();
  // The area measures in the next frame.
  await flushFrames();
  await userEvent.keyboard("{Escape}");
  await expect.element(button).toHaveFocus();
  await flushFrames();
  await expectNextStop(
    button,
    section.getByRole("link", { name: "Open the synced notes" }),
  );
  await expect.element(area).toHaveAttribute("tabindex", "-1");
});
