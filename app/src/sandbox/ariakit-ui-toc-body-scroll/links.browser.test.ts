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

// React can commit the current link a few frames after the scroll that changes
// it, so this retries.
async function expectCurrent(name: string) {
  await expect.poll(getCurrentName).toBe(name);
}

// Moves the body at once, as a wheel does.
async function scrollByHand(top: number) {
  document.body.scrollTo({ top, behavior: "instant" });
  // The scroll event schedules the update for the next frame, and the current
  // link can be the same before and after it.
  await flushFrames();
}

// Until two seconds after a click, content can still load and move the linked
// heading. No state tells when that time ends.
function waitForLoadingTime() {
  return new Promise((resolve) => setTimeout(resolve, 2000));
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

// Clicks the link and waits until its smooth scroll is on the way. A slow
// machine can draw no frame on the way, so this starts again in that case.
async function startSmoothScroll(name: string, from = 0) {
  await expect
    .poll(async () => {
      await scrollByHand(from);
      clickNow(name);
      const isNearStart = () => Math.abs(document.body.scrollTop - from) < 40;
      for (let i = 0; i < 60 && isNearStart(); i++) {
        await flushFrames(1);
      }
      const { scrollTop } = document.body;
      return scrollTop >= 40 && scrollTop <= getMaxScroll() - 40;
    })
    .toBe(true);
}

// Collects each name that becomes current.
function recordCurrentNames() {
  const names: string[] = [];
  const observer = new MutationObserver(() => {
    const name = getCurrentName();
    if (name && names.at(-1) !== name) {
      names.push(name);
    }
  });
  observer.observe(document.body, {
    subtree: true,
    attributeFilter: ["aria-current"],
  });
  onTestFinished(() => observer.disconnect());
  return names;
}

// The body keeps its scroll position from the test before it.
beforeEach(() => scrollByHand(0));

for (const height of [480, 700, 1000]) {
  test(`marks every clicked link in a window ${height}px tall`, async () => {
    await page.viewport(900, height);
    for (const name of [...sections, ...sections.toReversed()]) {
      await getLink(name).click();
      await waitForScrollEnd();
      await expectCurrent(name);
    }
  });
}

test("marks the link followed with the keyboard", async () => {
  getLink("Notes").element().focus();
  await userEvent.keyboard("{Enter}");
  await waitForScrollEnd();
  await expectCurrent("Notes");
});

test("marks the section of a hash that changes without a click", async () => {
  // As when a person edits the URL or goes back.
  location.hash = "#notes";
  await waitForScrollEnd();
  await expectCurrent("Notes");
});

test("marks a clicked link when the body is already at its end", async () => {
  await scrollByHand(getMaxScroll());
  await expectCurrent("Credits");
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
  await expect.poll(getCurrentName).not.toBe("Notes");
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
});

test("marks every section in order after a click near the end", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  await scrollByHand(0);
  // No link is current above the first section.
  await expect.poll(getCurrentName).toBeUndefined();
  const names = recordCurrentNames();
  const max = getMaxScroll();
  for (let top = 0; top <= max + 8; top += 8) {
    await scrollByHand(top);
  }
  await expectCurrent("Credits");
  // The hash still points to the section before the last one.
  expect(location.hash).toBe("#notes");
  expect(names).toEqual(sections);
});

test("follows the scroll right after the person leaves the clicked section", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  // Firefox can send this event of the click after the heading is in place.
  window.dispatchEvent(new HashChangeEvent("hashchange"));
  await scrollByHand(0);
  await expect.poll(getCurrentName).toBeUndefined();
  await scrollByHand(getMaxScroll());
  await expectCurrent("Credits");
});

test("follows the scroll after the clicked link goes and comes back", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  const button = page.getByRole("button", { name: "Show fewer links" });
  await button.click();
  await expect.element(getLink("Notes")).not.toBeInTheDocument();
  await scrollByHand(0);
  await scrollByHand(getMaxScroll());
  await expectCurrent("Styling");
  // The link can stay away until long after the page has loaded.
  await waitForLoadingTime();
  // The links register again while the hash is still the old one.
  await button.click();
  await expect.element(getLink("Notes")).toBeInTheDocument();
  await flushFrames();
  expect(location.hash).toBe("#notes");
  await expectCurrent("Credits");
});

// Adds content after the last section, which lets the body scroll further.
function addContent() {
  const max = getMaxScroll();
  const content = document.createElement("div");
  // The body is a flex container, which would shrink the content to fit.
  content.style.flexShrink = "0";
  content.style.height = `${document.body.scrollHeight - max}px`;
  document.body.append(content);
  onTestFinished(() => content.remove());
  expect(getMaxScroll()).toBeGreaterThan(max);
}

test("keeps the clicked link until its heading moves after content loads", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  addContent();
  // The content observer schedules an update for a later frame, and the current
  // link stays the same.
  await flushFrames(4);
  expect(getCurrentName()).toBe("Notes");
  await waitForLoadingTime();
  await scrollByHand(getMaxScroll());
  await expectCurrent("Credits");
});

test("keeps the linked section when content loads with the page", async () => {
  location.hash = "#notes";
  await waitForScrollEnd();
  await expectCurrent("Notes");
  addContent();
  // Browsers scroll to the hash again while the page loads.
  document.getElementById("notes")?.scrollIntoView({ behavior: "instant" });
  await flushFrames(4);
  expect(getCurrentName()).toBe("Notes");
});

// Replaces the heading with an equal one, as another article does.
async function withNextHeading(callback: () => Promise<void>) {
  const heading = document.getElementById("notes");
  const nextHeading = heading?.cloneNode(true);
  if (!heading || !(nextHeading instanceof HTMLElement)) {
    throw new Error("Missing heading");
  }
  heading.replaceWith(nextHeading);
  try {
    window.dispatchEvent(new Event("resize"));
    // The resize schedules an update for the next frame.
    await flushFrames(4);
    await callback();
  } finally {
    // React removes its own element when the test ends.
    nextHeading.replaceWith(heading);
  }
}

test("keeps the clicked link when its heading loads again", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  await withNextHeading(async () => {
    expect(getCurrentName()).toBe("Notes");
  });
});

test("marks the linked section of a page that shows before it scrolls", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  // A client router shows the page at its top, with another heading for the
  // same hash, and then scrolls to it.
  document.body.scrollTo({ top: 0, behavior: "instant" });
  await withNextHeading(async () => {
    expect(getCurrentName()).not.toBe("Notes");
    document.getElementById("notes")?.scrollIntoView({ behavior: "instant" });
    await expectCurrent("Notes");
  });
});

// Takes the heading out of the page, as a tab or a client router does, until
// the returned function shows it again.
function hideHeading() {
  const heading = document.getElementById("notes");
  const parent = heading?.parentElement;
  const next = heading?.nextSibling;
  if (!heading || !parent || !next) throw new Error("Missing heading");
  const showHeading = () => parent.insertBefore(heading, next);
  heading.remove();
  // React removes its own element when the test ends.
  onTestFinished(() => {
    showHeading();
  });
  return showHeading;
}

test("marks a heading that shows after the page follows its link", async () => {
  await scrollByHand(getMaxScroll());
  await expectCurrent("Credits");
  const showHeading = hideHeading();
  // A client router changes the URL, and then shows the section.
  location.hash = "#notes";
  await waitForLoadingTime();
  expect(getCurrentName()).toBe("Credits");
  showHeading().scrollIntoView({ behavior: "instant" });
  await expectCurrent("Notes");
});

test("marks a heading that shows with its link after the URL changes", async () => {
  const url = location.href;
  const button = page.getByRole("button", { name: "Show fewer links" });
  await button.click();
  await expect.element(getLink("Notes")).not.toBeInTheDocument();
  const showHeading = hideHeading();
  await scrollByHand(getMaxScroll());
  // A client router pushes the URL of a view, and then shows its section.
  history.pushState(null, "", "?details#notes");
  onTestFinished(() => history.replaceState(null, "", url));
  // The push schedules an update for the next frame, while both the heading and
  // its link are missing.
  await flushFrames(4);
  await button.click();
  await expect.element(getLink("Notes")).toBeInTheDocument();
  showHeading().scrollIntoView({ behavior: "instant" });
  await expectCurrent("Notes");
});

test("follows the scroll after another article replaces the heading", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  await waitForLoadingTime();
  await withNextHeading(() => expectCurrent("Credits"));
});

test("follows the scroll when an article comes after an unfinished scroll", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  await startSmoothScroll("Notes");
  await scrollByHand(0);
  await waitForLoadingTime();
  await scrollByHand(getMaxScroll());
  await expectCurrent("Credits");
  await withNextHeading(async () => {
    expect(getCurrentName()).toBe("Credits");
  });
});

test("follows the scroll when the linked heading comes back later", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  const showHeading = hideHeading();
  await scrollByHand(0);
  await waitForLoadingTime();
  await scrollByHand(getMaxScroll());
  await expectCurrent("Credits");
  showHeading();
  // The heading makes the page taller. The first update after it comes back can
  // take a few frames.
  await scrollByHand(getMaxScroll());
  await flushFrames(4);
  expect(getCurrentName()).toBe("Credits");
});

test("follows the scroll after the clicked link and its heading go and come back", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  const button = page.getByRole("button", { name: "Show fewer links" });
  // A filter removes both at the same time.
  const showHeading = hideHeading();
  button.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(getLink("Notes")).not.toBeInTheDocument();
  await scrollByHand(0);
  showHeading();
  await button.click();
  await expect.element(getLink("Notes")).toBeInTheDocument();
  await scrollByHand(getMaxScroll());
  await flushFrames(4);
  expect(getCurrentName()).toBe("Credits");
});

test("marks the clicked link after a smooth scroll", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  const names = recordCurrentNames();
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  // The current link never goes past the clicked link and back.
  expect(names).not.toContain("Credits");
});

test("follows the scroll on the way to the linked heading", async () => {
  // No link is current above the first section.
  await expect.poll(getCurrentName).toBeUndefined();
  const names = recordCurrentNames();
  // As in an app that scrolls to the heading by itself. In Safari, a smooth
  // scroll is so fast that a slow machine can draw no frame in a section.
  history.pushState(null, "", "#notes");
  const max = getMaxScroll();
  await scrollByHand(max * 0.7);
  await expectCurrent("Styling");
  // By hand, the last link would be current here.
  await scrollByHand(max - 10);
  await expectCurrent("Notes");
  await scrollByHand(max);
  // The current link stays the same, and React can commit another one a few
  // frames later.
  await flushFrames(4);
  expect(names).toEqual(["Styling", "Notes"]);
});

test("marks the clicked link when a filter changes the URL on the way", async () => {
  const url = location.href;
  addStyle("body { scroll-behavior: smooth; }");
  await startSmoothScroll("Notes");
  history.pushState(null, "", "?filter");
  onTestFinished(() => history.replaceState(null, "", url));
  await waitForScrollEnd();
  await expectCurrent("Notes");
});

test("marks the last of the links clicked during a smooth scroll", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  await startSmoothScroll("Credits");
  clickNow("Notes");
  await waitForScrollEnd();
  await expectCurrent("Notes");
});

test("marks a link clicked while the body scrolls the other way", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  await startSmoothScroll("Overview", getMaxScroll());
  // Firefox keeps some of the speed and scrolls up for a few more frames.
  clickNow("Notes");
  await waitForScrollEnd();
  await expectCurrent("Notes");
});

test("marks the link clicked right after another scroll", async () => {
  addStyle("body { scroll-behavior: smooth; }");
  // The scrollend event of the first scroll can fire during the second one. The
  // first one is instant, because browsers can drop the second one while a key
  // such as PageDown still scrolls the body. Related:
  // https://bugs.webkit.org/show_bug.cgi?id=325797
  document.body.scrollTo({ top: 40, behavior: "instant" });
  clickNow("Notes");
  await waitForScrollEnd();
  await expectCurrent("Notes");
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
  // Short of the place of the linked heading, the last one is current already.
  await scrollByHand(getMaxScroll() - 10);
  await expectCurrent("Credits");
  await scrollByHand(getMaxScroll());
  await expectCurrent("Credits");
});

test("keeps the current link when a handler cancels the click", async () => {
  const onClick = (event: MouseEvent) => event.preventDefault();
  const expectCanceled = async () => {
    await scrollByHand(getMaxScroll());
    await expectCurrent("Credits");
    document.addEventListener("click", onClick);
    await getLink("Notes").click();
    document.removeEventListener("click", onClick);
    // Another update, such as after a resize, finds no new landing.
    window.dispatchEvent(new Event("resize"));
    await flushFrames(4);
    expect(getCurrentName()).toBe("Credits");
  };
  await expectCanceled();
  // The same with the hash of the link in the URL already.
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  await scrollByHand(0);
  await expectCanceled();
  expect(location.hash).toBe("#notes");
});

// Clicks a link that is always on screen, and leads to itself or to the top.
// The body stays where it is, because the browser scrolls only the page to the
// top.
async function followOtherLink(href: "#footnote" | "#") {
  const link = document.createElement("a");
  link.href = href;
  link.id = "footnote";
  link.textContent = "Other link";
  link.style.cssText = "position: fixed; inset: auto auto 0 0;";
  document.body.append(link);
  onTestFinished(() => link.remove());
  await page.getByRole("link", { name: "Other link" }).click();
  await expect.poll(() => location.href.endsWith(href)).toBe(true);
}

test("keeps the clicked link when a footnote is on screen", async () => {
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  await followOtherLink("#footnote");
  // The click schedules an update for the next frame.
  await flushFrames(4);
  expect(getCurrentName()).toBe("Notes");
});

for (const href of ["#footnote", "#"] as const) {
  test(`follows the scroll when a link to ${href} comes before the linked heading`, async () => {
    const showHeading = hideHeading();
    await scrollByHand(getMaxScroll());
    await expectCurrent("Credits");
    await getLink("Notes").click();
    await expect.poll(() => location.hash).toBe("#notes");
    await followOtherLink(href);
    showHeading();
    await scrollByHand(getMaxScroll());
    await flushFrames(4);
    expect(getCurrentName()).toBe("Credits");
  });
}

test("forgets the clicked link on the next page with the same links", async () => {
  const url = location.href;
  await getLink("Notes").click();
  await waitForScrollEnd();
  await expectCurrent("Notes");
  // A client router shows a page with the same sections, at its end.
  history.pushState(null, "", "/another-page");
  onTestFinished(() => history.replaceState(null, "", url));
  window.dispatchEvent(new Event("resize"));
  await expectCurrent("Credits");
});
