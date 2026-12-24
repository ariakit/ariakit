import { beforeEach, expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { addStyle, flushFrames } from "#app/test-utils/browser.ts";

const sections = ["Overview", "Usage", "Styling", "Notes", "Credits"];

function getLink(name: string) {
  return page
    .getByRole("navigation", { name: "On this page" })
    .getByRole("link", { name });
}

function getCurrentName() {
  const nav = page.getByRole("navigation", { name: "On this page" }).element();
  return nav.querySelector("[aria-current]")?.textContent;
}

// Moves the body at once, as a wheel does.
async function scrollByHand(top: number) {
  document.body.scrollTo({ top, behavior: "instant" });
  // The scroll event schedules the update for the next frame, and the current
  // link can be the same before and after it.
  await flushFrames();
}

function getMaxScroll() {
  return document.body.scrollHeight - document.body.clientHeight;
}

// Waits until the body rests in the same place for a few frames. No state marks
// the end of a scroll that a link starts.
async function waitForScrollEnd() {
  let still = 0;
  let previous = Number.NaN;
  await expect
    .poll(
      async () => {
        await flushFrames();
        const { scrollTop } = document.body;
        still = scrollTop === previous ? still + 1 : 0;
        previous = scrollTop;
        return still;
      },
      { interval: 0, timeout: 5000 },
    )
    .toBeGreaterThan(5);
}

// Clicks the link from the page. A click from outside the page can return after
// a smooth scroll ends, which takes about 200ms in Safari.
function clickNow(name: string) {
  const link = getLink(name).element();
  if (!(link instanceof HTMLElement)) throw new Error(`Missing link ${name}`);
  link.click();
}

// Clicks the link and waits until its smooth scroll is on the way.
async function startSmoothScroll(name: string) {
  clickNow(name);
  for (let i = 0; i < 60 && document.body.scrollTop < 40; i++) {
    await flushFrames(1);
  }
  expect(document.body.scrollTop).toBeGreaterThanOrEqual(40);
  expect(document.body.scrollTop).toBeLessThan(getMaxScroll() - 40);
}

// The body keeps its scroll position from the test before it.
beforeEach(() => scrollByHand(0));

for (const height of [480, 700, 1000]) {
  test(`marks every clicked link in a window ${height}px tall`, async () => {
    await page.viewport(900, height);
    for (const name of [...sections, ...sections.toReversed()]) {
      await getLink(name).click();
      await waitForScrollEnd();
      expect(getCurrentName()).toBe(name);
    }
  });
}

test("marks the link followed with the keyboard", async () => {
  getLink("Notes").element().focus();
  await userEvent.keyboard("{Enter}");
  await waitForScrollEnd();
  expect(getCurrentName()).toBe("Notes");
});

test("marks a clicked link when the body is already at its end", async () => {
  await scrollByHand(getMaxScroll());
  expect(getCurrentName()).toBe("Credits");
  const { scrollTop } = document.body;
  await getLink("Notes").click();
  await expect
    .element(getLink("Notes"))
    .toHaveAttribute("aria-current", "location");
  expect(document.body.scrollTop).toBe(scrollTop);
});

test("marks a link clicked again after scrolling away", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await scrollByHand(0);
  expect(getCurrentName()).not.toBe("Notes");
  await getLink("Notes").click();
  await waitForScrollEnd();
  expect(getCurrentName()).toBe("Notes");
});

test("marks every section in order after a click near the end", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  expect(getCurrentName()).toBe("Notes");
  await scrollByHand(0);
  const names: (string | null | undefined)[] = [];
  const max = getMaxScroll();
  for (let top = 0; top <= max + 8; top += 8) {
    await scrollByHand(top);
    const name = getCurrentName();
    if (names.at(-1) !== name) {
      names.push(name);
    }
  }
  // The hash still points to the section before the last one.
  expect(location.hash).toBe("#notes");
  expect(names).toEqual(sections);
});

test("follows the scroll after the list of links changes", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await scrollByHand(0);
  await scrollByHand(getMaxScroll());
  expect(getCurrentName()).toBe("Credits");
  // The links that change register again while the hash is still the old one.
  await page.getByRole("button", { name: "Show fewer links" }).click();
  await expect.element(getLink("Overview")).not.toBeInTheDocument();
  await flushFrames();
  expect(location.hash).toBe("#notes");
  expect(getCurrentName()).toBe("Credits");
});

test("keeps the clicked link when content loads below its section", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  const { scrollTop } = document.body;
  const max = getMaxScroll();
  const content = document.createElement("div");
  // The body is a flex container, which would shrink the content to fit.
  content.style.flexShrink = "0";
  content.style.height = "2000px";
  document.body.append(content);
  onTestFinished(() => content.remove());
  expect(getMaxScroll()).toBeGreaterThan(max);
  // The content observer schedules an update for a later frame, and the current
  // link stays the same.
  await flushFrames(4);
  expect(getCurrentName()).toBe("Notes");
  expect(document.body.scrollTop).toBe(scrollTop);
});

test("marks the clicked link after a smooth scroll", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  const names = new Set<string | null | undefined>();
  const observer = new MutationObserver(() => names.add(getCurrentName()));
  observer.observe(document.body, {
    subtree: true,
    attributeFilter: ["aria-current"],
  });
  onTestFinished(() => observer.disconnect());
  await getLink("Notes").click();
  await waitForScrollEnd();
  expect(getCurrentName()).toBe("Notes");
  // The current link follows the scroll on the way, but never goes past the
  // clicked link and back.
  expect(names).toContain("Styling");
  expect(names).not.toContain("Credits");
});

test("marks the last of the links clicked during a smooth scroll", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  await startSmoothScroll("Credits");
  clickNow("Notes");
  await waitForScrollEnd();
  expect(getCurrentName()).toBe("Notes");
});

test("marks a link clicked while the body scrolls the other way", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  const max = getMaxScroll();
  await scrollByHand(max);
  clickNow("Overview");
  for (let i = 0; i < 60 && document.body.scrollTop > max - 40; i++) {
    await flushFrames(1);
  }
  expect(document.body.scrollTop).toBeGreaterThan(0);
  // Firefox keeps some of the speed and scrolls up for a few more frames.
  clickNow("Notes");
  await waitForScrollEnd();
  expect(getCurrentName()).toBe("Notes");
});

test("marks the link followed right after a key scrolls the body", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  getLink("Notes").element().focus();
  // The scrollend event of the first scroll can fire during the second one.
  await userEvent.keyboard("{PageDown}{Enter}");
  await waitForScrollEnd();
  expect(getCurrentName()).toBe("Notes");
});

test("follows the scroll after the person takes over a smooth scroll", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  await startSmoothScroll("Notes");
  // Read on with short pauses. No state tells when the link runs out of time to
  // bring its heading into place, two seconds after the click.
  for (const delta of [-60, 100, -60, 100, 40]) {
    await scrollByHand(document.body.scrollTop + delta);
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  await scrollByHand(getMaxScroll());
  expect(getCurrentName()).toBe("Credits");
});

test("keeps the current link when a link opens in another window", async () => {
  await scrollByHand(getMaxScroll());
  expect(getCurrentName()).toBe("Credits");
  // Keep the browser from opening the window.
  const onClick = (event: MouseEvent) => event.preventDefault();
  document.addEventListener("click", onClick);
  onTestFinished(() => document.removeEventListener("click", onClick));
  for (const modifier of ["ControlOrMeta", "Shift"] as const) {
    await getLink("Notes").click({ modifiers: [modifier] });
    // The click would mark the link in the next frame.
    await flushFrames();
    expect(getCurrentName()).toBe("Credits");
  }
});
