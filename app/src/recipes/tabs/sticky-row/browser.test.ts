import { beforeEach, describe, expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { getBoxOffset } from "#app/sandbox/ariakit-ui-glider/browser.test-helper.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { movePointer } from "#app/test-utils/browser/pointer.ts";

// The surface around the panels is the parent of each tab panel.
function getPanelSurface(panel: Locator) {
  const surface = panel.element().parentElement;
  if (!surface) throw new Error("The panel has no surface");
  return page.elementLocator(surface);
}

test("keeps the tabs and the toggle button at the top while the page scrolls the note", async () => {
  await page.viewport(900, 500);
  const tab = page.getByRole("tab", { name: "Trip" });
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  const tabBox = getBox(tab);
  const toggleBox = getBox(toggle);
  // The tabs start with the same space above them as beside the panel. The edge
  // of the panel can be a ring outside the box of the tabs, so the two spaces
  // can differ by that edge.
  const surface = getPanelSurface(page.getByRole("tabpanel", { name: "Trip" }));
  const spaceBeside = getSpaceBeside(surface);
  expect(Math.abs(tabBox.y - spaceBeside)).toBeLessThanOrEqual(1);
  page
    .getByText(/dining car/)
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(page.getByText(/night train/)).not.toBeInViewport();
  expect(getBox(tab).y).toBeCloseTo(tabBox.y, 0);
  expect(getBox(toggle).y).toBeCloseTo(toggleBox.y, 0);
});

describe(() => {
  // The page loads at this size. In WebKit, a wheel right after setViewportSize
  // can stop at the end of the page at the old height.
  beforeEach(() => page.viewport(900, 500));

  test("keeps the same space below the panel as beside it at the end of the page", async () => {
    const surface = getPanelSurface(
      page.getByRole("tabpanel", { name: "Trip" }),
    );
    await userEvent.pointer({ coords: { x: 450, y: 250 } });
    // The wheel moves the page to its end, past the last paragraph.
    await commands.wheel(0, 2000);
    await expect
      .poll(() => {
        const box = getBox(surface);
        return 500 - (box.y + box.height);
      })
      .toBeCloseTo(getSpaceBeside(surface), 0);
  });
});

test("fills the page with a short note", async () => {
  await page.viewport(900, 500);
  await page.getByRole("tab", { name: "Groceries" }).click();
  const surface = getPanelSurface(
    page.getByRole("tabpanel", { name: "Groceries" }),
  );
  await expect
    .element(page.getByRole("tabpanel", { name: "Groceries" }))
    .toBeVisible();
  const box = getBox(surface);
  const space = getSpaceBeside(surface);
  expect(500 - (box.y + box.height)).toBeCloseTo(space, 0);
  // The page has nothing to scroll.
  const overflow = document.documentElement.scrollHeight - window.innerHeight;
  expect(overflow).toBe(0);
});

test("keeps the toggle button and the logo in place and moves the first tab to the edge of the panel when the sidebar opens", async () => {
  await page.viewport(900, 500);
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  const logo = getLogo(getLogoName(page.getByText("Notes", { exact: true })));
  const tab = page.getByRole("tab", { name: "Trip" });
  const surface = getPanelSurface(page.getByRole("tabpanel", { name: "Trip" }));
  const closedToggle = getBox(toggle);
  const closedLogo = getBox(logo);
  const closedTab = getBox(tab);
  // While the sidebar is closed, the logo starts where the button ends, and the
  // first tab starts where the logo ends.
  expect(closedLogo.x).toBeCloseTo(closedToggle.x + closedToggle.width, 0);
  expect(closedTab.x).toBeCloseTo(closedLogo.x + closedLogo.width, 0);
  // The button has the box of a button of the tab row.
  const rowButton = getBox(page.getByRole("button", { name: "New note" }));
  expect(closedToggle.y).toBeCloseTo(rowButton.y, 0);
  expect(closedToggle.width).toBeCloseTo(rowButton.width, 0);
  expect(closedToggle.height).toBeCloseTo(rowButton.height, 0);
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("navigation", { name: "Notebooks" }))
    .toBeVisible();
  // The tabs follow the sidebar, so the positions settle with its fold.
  await expect.poll(() => getFirstTabInset(tab, surface)).toBeLessThan(0.5);
  const openToggle = getBox(toggle);
  expect(openToggle.x).toBeCloseTo(closedToggle.x, 0);
  expect(openToggle.y).toBeCloseTo(closedToggle.y, 0);
  const openLogo = getBox(logo);
  expect(openLogo.x).toBeCloseTo(closedLogo.x, 0);
  expect(openLogo.y).toBeCloseTo(closedLogo.y, 0);
  expect(getBox(tab).x).toBeGreaterThan(closedTab.x);
});

test("keeps the note on the center of the window when the sidebar opens", async () => {
  // The window is wide enough for the panel to keep the note on the center of
  // the window beside the open sidebar.
  await page.viewport(1280, 500);
  const paragraph = page.getByText(/night train/);
  const getCenter = () => {
    const box = getBox(paragraph);
    return box.x + box.width / 2;
  };
  expect(getCenter()).toBeCloseTo(640, 0);
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  await expect
    .element(page.getByRole("navigation", { name: "Notebooks" }))
    .toBeVisible();
  const tab = page.getByRole("tab", { name: "Trip" });
  const surface = getPanelSurface(page.getByRole("tabpanel", { name: "Trip" }));
  // The first tab reaches the edge of the panel when the fold ends.
  await expect.poll(() => getFirstTabInset(tab, surface)).toBeLessThan(0.5);
  expect(getCenter()).toBeCloseTo(640, 0);
});

test("keeps the folder of the glider on the first tab when the sidebar opens and closes", async () => {
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  const tab = page.getByRole("tab", { name: "Trip" });
  await expect.poll(() => getBoxOffset(tab)).toBeLessThan(1);
  await toggle.click();
  await expect
    .element(page.getByRole("navigation", { name: "Notebooks" }))
    .toBeVisible();
  // The indent of the tabs follows the sidebar, and the folder follows the
  // first tab to the edge of the panel.
  const surface = getPanelSurface(page.getByRole("tabpanel", { name: "Trip" }));
  await expect.poll(() => getFirstTabInset(tab, surface)).toBeLessThan(0.5);
  await expect.poll(() => getBoxOffset(tab)).toBeLessThan(1);
  await toggle.click();
  await expect
    .element(page.getByRole("navigation", { name: "Notebooks" }))
    .not.toBeInTheDocument();
  await expect.poll(() => getBoxOffset(tab)).toBeLessThan(1);
});

test("keeps the folder of the glider on a note while the pointer drags it", async () => {
  const tab = page.getByRole("tab", { name: "Trip" });
  const next = page.getByRole("tab", { name: "Workshop" });
  const from = getBox(tab);
  const to = getBox(next);
  const y = from.y + from.height / 2;
  const start = { x: from.x + from.width / 2, y };
  const end = { x: to.x + to.width / 2, y };
  await userEvent.pointer({ coords: start, keys: "[MouseLeft>]" });
  // The folder goes with the note on each frame of the drag. A folder that
  // traveled to the note would be behind it while the pointer moves, and would
  // reach it only after the pointer rests, so no state after the move shows the
  // difference. This reads the largest distance between the two on the frames
  // of the move.
  const farthest = new Promise<number>((resolve) => {
    const group = tab.element().closest(".ui-glider-group");
    const box = group?.querySelector('.ui-glider-box[data-selected="true"]');
    let distance = box ? 0 : Number.POSITIVE_INFINITY;
    let frames = 0;
    const step = () => {
      if (box) {
        const { left } = getBox(tab);
        const gap = Math.abs(left - box.getBoundingClientRect().left);
        distance = Math.max(distance, gap);
      }
      frames += 1;
      if (frames < 30) {
        requestAnimationFrame(step);
        return;
      }
      resolve(distance);
    };
    requestAnimationFrame(step);
  });
  await movePointer(start, end, 20);
  expect(await farthest).toBeLessThan(2);
  // The folder of the glider is behind all the notes, so the dragged note
  // paints its own surface, which covers the notes that it passes. At rest,
  // only the folder paints it.
  const getBackground = () => getComputedStyle(tab.element()).backgroundColor;
  expect(getBackground()).not.toBe("rgba(0, 0, 0, 0)");
  await expect.poll(() => getBox(next).x).toBeLessThan(from.x + 1);
  await userEvent.pointer("[/MouseLeft]");
  await expect
    .poll(() =>
      page
        .getByRole("tab")
        .elements()
        .map((element) => element.textContent),
    )
    .toEqual(["Workshop", "Trip", "Groceries"]);
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => getBoxOffset(tab)).toBeLessThan(1);
  await expect.poll(getBackground).toBe("rgba(0, 0, 0, 0)");
});

test("keeps the corner of the sticky frame with the corner of the panel while the folder travels", async () => {
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  const tab = page.getByRole("tab", { name: "Trip" });
  const surface = getPanelSurface(page.getByRole("tabpanel", { name: "Trip" }));
  // With the sidebar open, the first tab is at the edge of the panel, so the
  // panel and the frame start with a square corner.
  await expect.poll(() => getFirstTabInset(tab, surface)).toBeLessThan(0.5);
  await expect.poll(() => getBoxOffset(tab)).toBeLessThan(1);
  // The frame is a pseudo-element of the tab row, and the travel is motion, so
  // this reads both corners on each frame. The travel takes 200ms (the default
  // glider duration), and 30 frames cover it at 60Hz and at 120Hz.
  const workshop = page.getByRole("tab", { name: "Workshop" }).element();
  const row = workshop.closest(".ui-tab-row");
  const panels = row?.nextElementSibling;
  if (!row || !panels) throw new Error("Missing tab row or panels");
  if (!(workshop instanceof HTMLElement))
    throw new Error("Missing Workshop tab");
  const corners: Array<[number, number]> = [];
  workshop.click();
  for (let frame = 0; frame < 30; frame++) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    const frameStyle = getComputedStyle(row, "::after");
    const panelsStyle = getComputedStyle(panels);
    corners.push([
      Number.parseFloat(frameStyle.borderStartStartRadius),
      Number.parseFloat(panelsStyle.borderStartStartRadius),
    ]);
  }
  const differences = corners.map(([frame, panel]) => Math.abs(frame - panel));
  expect(corners.length).toBe(30);
  expect(Math.max(...differences)).toBeLessThan(0.5);
  // Both corners are round when the folder is away from the edge.
  expect(corners.at(-1)?.[0]).toBeGreaterThan(1);
});

test("keeps the same space on each side of the sidebar links", async () => {
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  await toggle.click();
  const link = page.getByRole("link", { name: "All notes" });
  await expect.element(link).toBeVisible();
  const tab = page.getByRole("tab", { name: "Trip" });
  const surface = getPanelSurface(page.getByRole("tabpanel", { name: "Trip" }));
  // The tabs follow the sidebar, so the positions settle with its fold.
  await expect.poll(() => getFirstTabInset(tab, surface)).toBeLessThan(0.5);
  // The links zoom in as the sidebar shows, which can end after the fold.
  await expect
    .poll(() => {
      const linkBox = getBox(link);
      const spaceAfter = getBox(surface).x - (linkBox.x + linkBox.width);
      return Math.abs(spaceAfter - linkBox.x);
    })
    .toBeLessThan(0.5);
  // The icon of the link is below the icon of the toggle button.
  await expect
    .poll(() => {
      const toggleIcon = getBox(toggle.getByCss("svg"));
      const linkIcon = getBox(link.getByCss("svg"));
      return Math.abs(linkIcon.x - toggleIcon.x);
    })
    .toBeLessThan(0.5);
});

test("lines up the logo with the toggle button and the tabs", () => {
  const name = getLogoName(page.getByText("Notes", { exact: true }));
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  const getMiddle = (locator: Locator) => {
    const box = getBox(locator);
    return box.y + box.height / 2;
  };
  // The name is in line with the labels of the tabs.
  const tabLabel = page
    .getByRole("tab", { name: "Trip" })
    .getByText("Trip", { exact: true });
  expect(getMiddle(name)).toBeCloseTo(getMiddle(tabLabel), 0);
  // The mark of the logo has the size of the icon of the button, and it is in
  // line with it.
  const mark = getBox(getLogo(name).getByCss("svg"));
  const icon = getBox(toggle.getByCss("svg"));
  expect(mark.width).toBeCloseTo(icon.width, 0);
  expect(mark.y).toBeCloseTo(icon.y, 0);
});

test("keeps the separator before the logo while the pointer is on the logo", async () => {
  const logo = getLogo(getLogoName(page.getByText("Notes", { exact: true })));
  // The separator is hidden from screen readers, so it has no role or name.
  const separator = logo.element().previousElementSibling;
  if (!(separator instanceof HTMLElement))
    throw new Error("Missing logo separator");
  await expect.element(separator).toHaveStyle("opacity: 1");
  // The toggle button has a hover surface, so the separator gives way to it.
  await page.getByRole("button", { name: "Toggle sidebar" }).hover();
  await expect.element(separator).toHaveStyle("opacity: 0");
  // The logo is static, so the separator shows beside it again. Each step waits
  // for a change, so the fade of the separator can't hide a failure.
  await logo.hover();
  await expect.element(separator).toHaveStyle("opacity: 1");
});

test("keeps the selected note whole in view while the sidebar opens", async () => {
  await page.viewport(900, 500);
  const newNote = page.getByRole("button", { name: "New note" });
  for (let count = 1; count <= 7; count++) {
    await newNote.click();
  }
  const tab = page.getByRole("tab", { name: "Note 7" });
  await expect.element(tab).toBeInViewport({ ratio: 1 });
  // The sidebar makes the strip narrower, and the strip scrolls with it.
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  const link = page.getByRole("link", { name: "All notes" });
  await expect.element(link).toBeVisible();
  // The tab shows whole at the start of the fold too, so this waits for the end
  // of the fold: the panel is then as far from the links as the links are from
  // the side of the window.
  const surface = getPanelSurface(
    page.getByRole("tabpanel", { name: "Note 7" }),
  );
  await expect
    .poll(() => {
      const linkBox = getBox(link);
      const surfaceBox = getBox(surface);
      return surfaceBox.x - (linkBox.x + linkBox.width) - linkBox.x;
    })
    .toBeCloseTo(0, 0);
  await expect.element(tab).toBeInViewport({ ratio: 1 });
});

test("keeps the tabs that scroll and the scroll button after the logo", async () => {
  await page.viewport(900, 500);
  const newNote = page.getByRole("button", { name: "New note" });
  for (let count = 1; count <= 7; count++) {
    await newNote.click();
  }
  const tab = page.getByRole("tab", { name: "Note 7" });
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  // A new note comes into view at the end of the full row. The strip clips the
  // tabs that are out of its view.
  await expect.element(tab).toBeInViewport({ ratio: 1 });
  // The strip scrolled to its end, so the button that scrolls back shows at the
  // start of the strip, after the logo.
  const previous = page.getByRole("button", { name: "Previous tabs" });
  await expect.element(previous).toBeVisible();
  const logo = getBox(
    getLogo(getLogoName(page.getByText("Notes", { exact: true }))),
  );
  const previousBox = getBox(previous);
  expect(previousBox.x).toBeGreaterThanOrEqual(logo.x + logo.width);
  // The first tab scrolled out of view, not under the logo.
  await expect
    .element(page.getByRole("tab", { name: "Trip" }))
    .not.toBeInViewport();
});

test("keeps the sidebar links in place while the sidebar opens", async () => {
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  await toggle.click();
  const link = page.getByRole("link", { name: "All notes" });
  await expect.element(link).toBeVisible();
  // The link is in the page from the first frame of the fold, so its place on
  // each frame shows whether it moves. The samples end when the first tab
  // stops, which is when the fold ends.
  const element = link.element();
  const tab = document.querySelector("[role='tab']");
  const samples: number[] = [];
  let lastTabPlace = Number.NaN;
  let still = 0;
  while (still < 5 && samples.length < 300) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    samples.push(element.getBoundingClientRect().x);
    const tabPlace = tab?.getBoundingClientRect().x ?? 0;
    still = tabPlace === lastTabPlace ? still + 1 : 0;
    lastTabPlace = tabPlace;
  }
  // The panel grows from 95% of its size, from its top corner at the side of
  // the window, so the link moves by less than a pixel. A panel that moves with
  // main would move by its whole width.
  expect(Math.max(...samples) - Math.min(...samples)).toBeLessThan(1.5);
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
});

test("scrolls a link that gets the focus out from under the sticky row", async () => {
  await page.viewport(900, 500);
  const link = page.getByRole("link", { name: "booking" });
  const tabBox = getBox(page.getByRole("tab", { name: "Trip" }));
  const rowEnd = tabBox.y + tabBox.height;
  // The wheel moves the link under the row, where it is still in the window. A
  // browser doesn't scroll an element that is in the window when it gets the
  // focus, unless the scroll padding of the page covers it.
  const start = getBox(link).y;
  await userEvent.pointer({ coords: { x: 450, y: 250 } });
  await commands.wheel(0, start - tabBox.y);
  await expect.poll(() => getBox(link).y).toBeLessThan(rowEnd - 10);
  await expect.element(link).toBeInViewport();
  // Safari skips links on the Tab key by default, so the link gets the focus
  // from a script. The browser scrolls it into view in the same way.
  link.element().focus();
  await expect.element(link).toHaveFocus();
  // The link shows in the frame below the tabs, not under the row.
  await expect.poll(() => getBox(link).y).toBeGreaterThan(rowEnd);
});

/** The distance between the first tab and the start edge of the panel. */
function getFirstTabInset(tab: Locator, surface: Locator) {
  const tabBox = getBox(tab);
  const surfaceBox = getBox(surface);
  return Math.abs(tabBox.x - surfaceBox.x);
}

/** The space between the panel and the side of the page. */
function getSpaceBeside(surface: Locator) {
  const box = getBox(surface);
  return window.innerWidth - box.right;
}

/**
 * The name of the logo that shows. An invisible copy of the logo holds its room
 * before the tabs, hidden from screen readers.
 */
function getLogoName(text: Locator) {
  const visible = text
    .elements()
    .find((element) => !element.closest("[aria-hidden=true]"));
  if (!visible) throw new Error("Missing visible logo");
  return page.elementLocator(visible);
}

/** The frame of the logo, around its mark and its name. */
function getLogo(name: Locator) {
  const logo = name.element().parentElement;
  if (!logo) throw new Error("Missing logo frame");
  return page.elementLocator(logo);
}
