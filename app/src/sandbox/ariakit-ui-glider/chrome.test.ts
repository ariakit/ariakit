import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { examples } from "#app/test-utils/browser.ts";
import { hoverOver, tabTo } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  afterPaint,
  setTravelTime,
  SLOW_TRAVEL,
  VERY_SLOW_TRAVEL,
  getControl,
} from "./browser.test-helper.ts";

// Returns how many places are on the way between the first and the last place,
// at least a pixel from each, such as those of a tab that moves while another
// tab shrinks.
function countBetween(places: number[]) {
  const first = places[0];
  const last = places.at(-1);
  if (first == null) return 0;
  if (last == null) return 0;
  const low = Math.min(first, last) + 1;
  const high = Math.max(first, last) - 1;
  return places.filter((place) => place > low && place < high).length;
}

test(
  "names each tab panel after its selected tab",
  examples("Folder tabs", "Mixed tab kinds", "Flat tab before folders"),
  async () => {
    for (const [name, tab] of [
      ["Folder tabs", "Day"],
      ["Mixed tab kinds", "Folder"],
      ["Flat tab before folders", "Flat"],
    ] as const) {
      const box = page.getByRole("article", { name });
      await expect
        .element(box.getByRole("tab", { name: tab }))
        .toHaveAttribute("aria-selected", "true");
      await expect
        .element(box.getByRole("tabpanel", { name: tab }))
        .toBeVisible();
    }
  },
);

test(
  "shows the focus state of the selected folder on its box",
  examples("Folder tabs"),
  async () => {
    const box = page.getByRole("article");
    const week = box.getByRole("tab", { name: "Week" });
    await week.click();
    // Tab moves the focus to the panel and Shift+Tab moves it back, with no new
    // selection.
    await userEvent.tab();
    await expect.element(week).not.toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(week).toHaveFocus();
    await expect.element(week).toHaveAttribute("aria-selected", "true");
    // The box is presentation with aria-hidden, so this probe reads it from the
    // DOM. The group hides the folder edges of the selected tab, so the box
    // draws its focus state.
    const glider = box.getByCss('.ui-glider-box[data-selected="true"]');
    await expect.element(glider).toHaveAttribute("data-focus-visible");
  },
);

// The focus ring can have a color close to the box behind it, so the segment
// draws a gap between the two. The hover state clears the other shadows of the
// segment, and it isn't in the page captures.
test(
  "keeps the gap of a focused segment while hovered",
  examples("Inverted with hover glider"),
  async () => {
    const segment = page.getByRole("radio", { name: "List" });
    const gap = () => getComputedStyle(getControl(segment)).boxShadow;
    await segment.click();
    await expect.element(segment).toBeChecked();
    await tabTo(segment);
    await userEvent.unhover(segment);
    await expect.poll(gap).toMatch(/ 1px inset$/);
    const resting = gap();
    await hoverOver(segment);
    await afterPaint();
    expect(gap()).toBe(resting);
  },
);

test(
  "keeps the icons of a sprite in the copies",
  examples("Icons from a sprite"),
  async () => {
    // The slow travel time keeps the copies in the box long enough to read
    // them.
    await setTravelTime(SLOW_TRAVEL);
    const article = page.getByRole("article");
    await article.getByRole("radio", { name: "Calendar" }).click();
    // The copies are presentation with aria-hidden, so this probe reads them
    // from the DOM.
    await expect
      .poll(() => {
        const uses = article.getByCss(".ui-glider-copy use").elements();
        return (
          uses.length > 0 &&
          uses.every((use) => use.getAttribute("href") === "#glider-sprite-dot")
        );
      })
      .toBe(true);
  },
);

test(
  "changes a :has() rule on the checked value around the group with the selection",
  examples("Checked value around the group"),
  async () => {
    // The slow travel time keeps the copies in the box long enough to read the
    // prices while the box travels.
    await setTravelTime(SLOW_TRAVEL);
    const box = page.getByRole("article");
    const monthly = box.getByRole("radio", { name: "Monthly" });
    const yearly = box.getByRole("radio", { name: "Yearly" });
    const monthlyPrice = box.getByText("$12 per month");
    const yearlyPrice = box.getByText("$120 per year");
    // The mask is presentation, so these probes read it from the DOM. An item
    // has it while the box travels to it, and loses it with the copies.
    const yearlyControl = getControl(yearly);
    const monthlyControl = getControl(monthly);
    await yearly.click();
    await expect.element(yearlyPrice).toBeVisible();
    // A new selection while the box travels copies only the items between the
    // box and Monthly, which can leave out Yearly. So the box first stops on
    // Yearly.
    await expect.element(yearlyControl).toHaveAttribute("data-glider-masked");
    await expect
      .element(yearlyControl)
      .not.toHaveAttribute("data-glider-masked");
    await monthly.click();
    await expect.element(monthlyControl).toHaveAttribute("data-glider-masked");
    // These reads don't retry, because the prices must change before the copies
    // leave. The box still travels after them, as the mask shows.
    expect(yearlyPrice.element()).not.toBeVisible();
    expect(monthlyPrice.element()).toBeVisible();
    await expect.element(monthlyControl).toHaveAttribute("data-glider-masked");
  },
);

test(
  "changes a :has() rule on an unchecked value around the group with the selection",
  examples("Checked value around the group"),
  async () => {
    // The slow travel time keeps the copies in the box long enough to read the
    // promo while the box travels.
    await setTravelTime(SLOW_TRAVEL);
    const box = page.getByRole("article");
    const yearly = box.getByRole("radio", { name: "Yearly" });
    const promo = box.getByText("Save $24 with yearly billing");
    await expect.element(promo).toBeVisible();
    await yearly.click();
    // The mask is presentation, so these probes read it from the DOM. While
    // Yearly has it, an idle copy of Yearly shows its content.
    const control = getControl(yearly);
    await expect.element(control).toHaveAttribute("data-glider-masked");
    // This read doesn't retry, because the promo must hide before the copies
    // leave. The box still travels after it, as the mask shows.
    expect(promo.element()).not.toBeVisible();
    await expect.element(control).toHaveAttribute("data-glider-masked");
  },
);

test(
  "keeps a rule on the value of the checked item on its copy in the box",
  examples("Checked value around the group"),
  async () => {
    // The slow travel time keeps the copies in the box long enough to read
    // them.
    await setTravelTime(SLOW_TRAVEL);
    const article = page.getByRole("article");
    const yearly = article.getByRole("radio", { name: "Yearly" });
    const control = getControl(yearly);
    await yearly.click();
    await expect
      .element(control)
      .toHaveStyle("text-decoration-line: underline");
    await expect.element(control).toHaveAttribute("data-glider-masked");
    // The copies are presentation, so this probe reads them from the DOM. The
    // copy of Yearly in the box shows its text while the box travels to it.
    const copy = article
      .getByCss(".ui-glider-window .ui-glider-copy")
      .elements()
      .find((element) => element.textContent?.includes("Yearly"));
    if (!copy) throw new Error("Missing copy of Yearly");
    expect(getComputedStyle(copy).textDecorationLine).toBe("underline");
  },
);

test(
  "shows a new count in the copies while the box travels",
  examples("A count that changes"),
  async () => {
    // The very slow travel time keeps the copies in the box long enough to add
    // a card.
    await setTravelTime(VERY_SLOW_TRAVEL);
    const box = page.getByRole("article");
    const calendar = box.getByRole("radio", { name: "Calendar" });
    await calendar.click();
    const control = getControl(calendar);
    await expect.element(control).toHaveAttribute("data-glider-masked");
    // The first card adds the badge to Board, and the second one changes only
    // the text of the badge.
    await box.getByRole("button", { name: "Add a card" }).click();
    await box.getByRole("button", { name: "Add a card" }).click();
    // The copies are presentation with aria-hidden, so this probe reads them
    // from the DOM. The box travels over Board, so Board has a copy in it.
    await expect
      .poll(() => {
        const copies = box.getByCss(".ui-glider-copy").elements();
        const texts = copies.map((copy) => copy.textContent?.trim());
        return texts.find((text) => text?.startsWith("Board"));
      })
      .toBe("Board2");
  },
);

// Chrome shrinks a closed tab to no width. A browser that can't animate a width
// from auto removes the tab at once, so the next tab doesn't move.
test(
  "moves the selected box at once to the tab that takes the place of a closed tab",
  examples("Closable tabs"),
  async () => {
    const box = page.getByRole("article");
    const week = box.getByRole("tab", { name: "Week" });
    await expect.element(week).toHaveAttribute("aria-selected", "true");
    week.element().focus();
    await expect.element(week).toHaveFocus();
    // The box is presentation, and the closed tab shrinks on each frame, so
    // this probe reads the box and the selected tab in each frame of the
    // shrink. The glider observed the tab first, so it places the box before
    // this observer reads it, in the frame that shows. A read in a later task
    // can see the tabs at a later time than that frame on a busy machine.
    const tab = week.element();
    const strip = box.getByRole("tablist").element();
    const samples: Array<{ left: number; offset: number }> = [];
    const sample = () => {
      const selected = strip.querySelector(
        "[role='tab'][aria-selected='true']",
      );
      const glider = strip.querySelector(
        '.ui-glider-box[data-selected="true"]',
      );
      if (!selected || !glider) return;
      const { left } = selected.getBoundingClientRect();
      const offset = Math.abs(glider.getBoundingClientRect().left - left);
      samples.push({ left, offset });
    };
    const observer = new ResizeObserver(sample);
    observer.observe(tab, { box: "border-box" });
    tab.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Delete", bubbles: true }),
    );
    for (let frame = 0; frame < 30 && tab.isConnected; frame++) {
      await afterPaint();
    }
    observer.disconnect();
    // Month moves once more when Week leaves the DOM, and then the tabs stay in
    // place, so a read after a frame sees the frame that shows.
    for (let frame = 0; frame < 3; frame++) {
      await afterPaint();
      sample();
    }
    // Month moves into the place of Week, so the box has a moving target.
    const lefts = samples.map(({ left }) => left);
    expect(Math.max(...lefts) - Math.min(...lefts)).toBeGreaterThan(10);
    // The shrink takes a fixed 200ms, so a busy machine can draw only a few
    // frames of it. One frame with Month on its way is enough to show the box
    // with it there.
    expect(countBetween(lefts)).toBeGreaterThan(0);
    const offsets = samples.map(({ offset }) => offset);
    expect(Math.max(...offsets)).toBeLessThan(1);
    await expect
      .element(box.getByRole("tab", { name: "Month" }))
      .toHaveAttribute("aria-selected", "true");
    await expect
      .element(box.getByRole("tab", { name: "Week" }))
      .toHaveLength(0);
  },
);

// Chrome shrinks a closed tab to no width, like in the test above.
test(
  "moves the hover box at once with a tab that moves while a tab closes",
  examples("Closable tabs"),
  async () => {
    const box = page.getByRole("article");
    const month = box.getByRole("tab", { name: "Month" });
    const year = box.getByRole("tab", { name: "Year" });
    await year.hover();
    // The hover box is presentation with aria-hidden, so this probe reads it
    // and Year in each frame of the shrink of Month, after the glider places
    // the box, like in the test above. The close mark is aria-hidden too, so
    // the probe presses it on the frame where the samples start. The pointer
    // stays in the strip, so the hover box stays on Year while Year moves.
    const tab = month.element();
    const hovered = year.element();
    const strip = box.getByRole("tablist").element();
    const mark = tab.querySelector(":scope > [aria-hidden]:last-child");
    if (!(mark instanceof HTMLElement)) throw new Error("Missing close mark");
    const samples: Array<{ place: number; offset: number }> = [];
    const observer = new ResizeObserver(() => {
      const glider = strip.querySelector(".ui-glider-box.ui-hovered");
      if (!glider) return;
      const { left } = hovered.getBoundingClientRect();
      const offset = Math.abs(glider.getBoundingClientRect().left - left);
      // The strip can scroll back while Month shrinks, which keeps Year in
      // place on the screen, so this reads its place in the strip.
      samples.push({ place: left + strip.scrollLeft, offset });
    });
    observer.observe(tab, { box: "border-box" });
    mark.click();
    for (let frame = 0; frame < 30 && tab.isConnected; frame++) {
      await afterPaint();
    }
    observer.disconnect();
    // Year moves in the strip, so the hover box has a moving target.
    const places = samples.map(({ place }) => place);
    expect(Math.max(...places) - Math.min(...places)).toBeGreaterThan(10);
    // The shrink takes a fixed 200ms, like in the test above, so one frame with
    // Year on its way is enough.
    expect(countBetween(places)).toBeGreaterThan(0);
    const offsets = samples.map(({ offset }) => offset);
    expect(Math.max(...offsets)).toBeLessThan(1);
    await expect
      .element(box.getByRole("tab", { name: "Month" }))
      .toHaveLength(0);
  },
);

// Chrome shrinks a closed tab to no width, like in the tests above. Without
// Day, the strip doesn't overflow at this width, so Month keeps its place and
// its distance to the end of the strip while Year closes.
test(
  "ends a travel at once when a tab after its target closes",
  examples("Closable tabs"),
  async () => {
    await page.viewport(700, 800);
    const box = page.getByRole("article");
    // The close mark is presentation with aria-hidden, so this probe presses
    // it.
    {
      const tab = box.getByRole("tab", { name: "Day" }).element();
      const mark = tab.querySelector(":scope > [aria-hidden]:last-child");
      if (mark instanceof HTMLElement) {
        mark.click();
      }
    }
    await expect.element(box.getByRole("tab", { name: "Day" })).toHaveLength(0);
    await setTravelTime(VERY_SLOW_TRAVEL);
    const month = box.getByRole("tab", { name: "Month" });
    await month.click();
    await expect.element(month).toHaveAttribute("aria-selected", "true");
    // The box and the close mark are presentation with aria-hidden, so this
    // probe presses the mark of Year and reads the box after Year leaves. The
    // tabs then stay in place, so a read after a frame sees the frame that
    // shows.
    const tab = box.getByRole("tab", { name: "Year" }).element();
    const strip = box.getByRole("tablist").element();
    const mark = tab.querySelector(":scope > [aria-hidden]:last-child");
    if (!(mark instanceof HTMLElement)) throw new Error("Missing close mark");
    const overflow = strip.scrollWidth - strip.clientWidth;
    mark.click();
    for (let frame = 0; frame < 60 && tab.isConnected; frame++) {
      await afterPaint();
    }
    for (let frame = 0; frame < 2; frame++) {
      await afterPaint();
    }
    const selected = strip.querySelector("[role='tab'][aria-selected='true']");
    const glider = strip.querySelector('.ui-glider-box[data-selected="true"]');
    if (!selected || !glider)
      throw new Error("Missing selected tab or glider box");
    const { left } = selected.getBoundingClientRect();
    const offset = Math.abs(glider.getBoundingClientRect().left - left);
    // A strip that overflows would change the distance from Month to its end
    // while Year closes, which would move the box at once anyway.
    expect(overflow).toBe(0);
    // The travel to Month takes 3 seconds, but the items settle in a fraction
    // of that, and the box goes to Month at once with them.
    expect(offset).toBeLessThan(1);
  },
);

// Chrome shrinks a closed tab to no width, like in the tests above.
test(
  "lets the panel transition again when the glider turns off while a tab closes",
  examples("Closable tabs"),
  async () => {
    const box = page.getByRole("article");
    const week = box.getByRole("tab", { name: "Week" });
    week.element().focus();
    await expect.element(week).toHaveFocus();
    const hydrated = page.getByRole("checkbox", { name: /^Hydrated/ });
    // The panel follows the box, which stays instant while Week shrinks. The
    // glider turns off after it moved the box at once a few times, and before
    // Week leaves, so this probe presses Delete and clears the checkbox two
    // frames later. The panel is presentation for the transition, so the probe
    // reads its computed style, which has no transition while it is instant.
    const checkbox = hydrated.element() as HTMLInputElement;
    const tab = week.element();
    const follower = box.getByCss(".ui-glider-follower").element();
    tab.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Delete", bubbles: true }),
    );
    for (let frame = 0; frame < 2; frame++) {
      await afterPaint();
    }
    const before = getComputedStyle(follower).transitionProperty;
    checkbox.click();
    // The glider turned off while the panel was still instant.
    expect(before).toBe("none");
    await expect.element(hydrated).not.toBeChecked();
    await expect.element(week).toHaveLength(0);
    const panel = box.getByRole("tabpanel", { name: "Month" });
    await expect
      .poll(() => {
        const follower = panel.element().closest(".ui-glider-follower");
        return follower && getComputedStyle(follower).transitionProperty;
      })
      .toBe("--glider-travel-start, --glider-travel-end");
  },
);
