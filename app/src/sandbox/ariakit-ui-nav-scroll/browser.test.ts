import { createElement, useEffect } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { expect, onTestFinished, test, vi } from "vitest";
import { page } from "vitest/browser";
import { addStyle, flushFrames } from "#app/test-utils/browser.ts";
import { countTimedAnimations } from "#app/test-utils/browser/ariakit-ui.ts";
import { Docs } from "./index.react.tsx";

function getNav(name: string) {
  return page.getByRole("navigation", { name });
}

function getLink(nav: string, name: string) {
  return getNav(nav).getByRole("link", { name, exact: true });
}

function click(name: string) {
  return page.getByRole("button", { name, exact: true }).click();
}

function getTop(nav: string, name: string) {
  return Math.round(getLink(nav, name).element().getBoundingClientRect().top);
}

function getMiddle(element: Element) {
  const { top, bottom } = element.getBoundingClientRect();
  return (top + bottom) / 2;
}

/**
 * Whether the list shows the middle of the row, also when the list itself is
 * out of the viewport.
 */
function isInList(nav: string, row: Element) {
  const list = getNav(nav).element().parentElement;
  if (!list) return false;
  const { top, bottom } = list.getBoundingClientRect();
  return getMiddle(row) > top && getMiddle(row) < bottom;
}

interface HydratedDocsProps {
  onHydrate?: () => void;
}

function HydratedDocs({ onHydrate }: HydratedDocsProps) {
  useEffect(() => onHydrate?.(), [onHydrate]);
  return createElement(Docs);
}

test("shows the current link when the navigation mounts", async () => {
  await expect.element(getLink("Docs", "Page 28")).toBeInViewport();
  await expect.element(getLink("Filled", "Guide 28")).toBeInViewport();
  await expect.element(getLink("Plain", "Guide 28")).toBeInViewport();
  expect(window.scrollY).toBe(0);
});

test("shows the new current link", async () => {
  await click("First docs");
  await expect.element(getLink("Docs", "Page 2")).toBeInViewport();
  await click("Last docs");
  await expect.element(getLink("Docs", "Page 25")).toBeInViewport();
});

test("shows the new current link before the next frame", async () => {
  const link = getLink("Docs", "Page 2").element();
  const inList = new Promise<boolean>((resolve) => {
    // Runs after the observer of the navigation, in the same task.
    const observer = new MutationObserver(() => {
      observer.disconnect();
      const list = getNav("Docs").element().parentElement;
      const top = list?.getBoundingClientRect().top;
      resolve(top != null && link.getBoundingClientRect().top >= top);
    });
    observer.observe(link, { attributeFilter: ["aria-current"] });
  });
  await click("First docs");
  expect(await inList).toBe(true);
});

test("keeps the list still when the new current link is in view", async () => {
  await click("Last docs");
  await expect.element(getLink("Docs", "Page 25")).toBeInViewport();
  const top = getTop("Docs", "Page 24");
  await click("Previous docs");
  await expect
    .element(getLink("Docs", "Page 24"))
    .toHaveAttribute("aria-current", "page");
  // Nothing shows that the list won't scroll. It would scroll by the next
  // frame.
  await flushFrames();
  expect(getTop("Docs", "Page 24")).toBe(top);
});

test("shows the current link each time a hidden navigation shows", async () => {
  await expect.element(getLink("Docs", "Page 28")).toBeInViewport();
  getLink("Docs", "Page 1").element().scrollIntoView();
  await expect.element(getLink("Docs", "Page 28")).not.toBeInViewport();
  await click("Toggle docs");
  await expect.element(getNav("Docs")).not.toBeInTheDocument();
  await click("Toggle docs");
  await expect.element(getLink("Docs", "Page 28")).toBeInViewport();
  await click("Toggle docs");
  await click("First docs");
  await click("Toggle docs");
  await expect.element(getLink("Docs", "Page 2")).toBeInViewport();
});

// Each filled section scrolls its own links, and the frame scrolls the plain
// ones, so the plain list can scroll only as far as the section has opened.
for (const label of ["Filled", "Plain", "Lazy"]) {
  test(`shows the current link in the middle when its section opens in the ${label} navigation`, async () => {
    const nav = getNav(label).element();
    await getNav(label).getByRole("button", { name: "Guides" }).click();
    await expect.element(getLink(label, "Guide 28")).not.toBeInTheDocument();
    await click(`Last component of ${label}`);
    const link = getLink(label, "Component 25");
    await expect.element(link).toBeInViewport();
    // The section grows while it opens, so the middle counts at the end.
    await expect
      .poll(() => {
        const list =
          label === "Filled"
            ? link.element().closest(".ui-disclosure-content-body")
            : nav.parentElement;
        if (!list) return null;
        const animations = nav.getAnimations({ subtree: true });
        if (countTimedAnimations(animations)) return null;
        return Math.abs(getMiddle(list) - getMiddle(link.element()));
      })
      .toBeLessThan(2);
    await click(`First recipe of ${label}`);
    await expect.element(getLink(label, "Recipe 1")).toBeInViewport();
  });
}

test("leaves the list to the person who scrolls it while a section opens", async () => {
  const nav = getNav("Plain").element();
  const list = nav.parentElement;
  const scrolled = new Promise<void>((resolve) => {
    const onTransitionRun = () => {
      list?.dispatchEvent(new WheelEvent("wheel", { bubbles: true }));
      list?.scrollTo({ top: 0, behavior: "instant" });
      resolve();
    };
    nav.addEventListener("transitionrun", onTransitionRun, { once: true });
  });
  await click("Last component of Plain");
  await scrolled;
  await expect.poll(() => nav.getAnimations({ subtree: true }).length).toBe(0);
  expect(list?.scrollTop).toBe(0);
});

test("shows the current link in a section that opens again without its button", async () => {
  const button = getNav("Plain").getByRole("button", { name: "Guides" });
  await expect.element(getLink("Plain", "Guide 28")).toBeInViewport();
  await button.click();
  await expect.element(getLink("Plain", "Guide 28")).not.toBeInTheDocument();
  // Nothing else shows that the navigation saw the link go away. Its resize
  // observer reports that in the next frame.
  await flushFrames();
  const element = button.element() as HTMLElement;
  // The navigation learns from a resize observer that the section closed. It
  // runs at the end of the next frame, and nothing on the page shows it.
  await flushFrames();
  // The app opens the section, so the focus is not on its button.
  element.blur();
  element.click();
  await expect.element(getLink("Plain", "Guide 28")).toBeInViewport();
});

test("leaves the list alone when a section opens and its link is no longer current", async () => {
  const nav = getNav("Plain").element();
  const list = nav.parentElement;
  const button = page.getByRole("button", { name: "No page of Plain" });
  const scrolled = new Promise<void>((resolve) => {
    const onTransitionRun = async () => {
      (button.element() as HTMLElement).click();
      await expect
        .element(getLink("Plain", "Component 25"))
        .not.toHaveAttribute("aria-current");
      list?.scrollTo({ top: 0, behavior: "instant" });
      resolve();
    };
    nav.addEventListener("transitionrun", onTransitionRun, { once: true });
  });
  await click("Last component of Plain");
  await scrolled;
  await expect.poll(() => nav.getAnimations({ subtree: true }).length).toBe(0);
  expect(list?.scrollTop).toBe(0);
});

// A dialog can scale while it opens.
test("shows the new current link in a scaled list", async () => {
  const list = getNav("Docs").element().parentElement;
  list?.style.setProperty("scale", "0.5");
  await click("First docs");
  await expect.element(getLink("Docs", "Page 2")).toBeInViewport();
  await click("Last docs");
  await expect.element(getLink("Docs", "Page 25")).toBeInViewport();
});

test("puts the new current link in the middle of a list with a fractional height", async () => {
  const list = getNav("Docs").element().parentElement;
  if (!list) throw new Error("The navigation has no list");
  list.style.setProperty("height", "240.5px");
  await click("First docs");
  await expect.element(getLink("Docs", "Page 2")).toBeInViewport();
  await click("Previous docs");
  const link = getLink("Docs", "Page 24");
  await expect.element(link).toBeInViewport();
  expect(Math.abs(getMiddle(link.element()) - getMiddle(list))).toBeLessThan(1);
});

test("shows the current link in the middle of a fixed navigation that grows", async () => {
  // The navigation starts to grow each time it shows.
  addStyle(`[aria-label="Docs"] {
    position: fixed;
    height: 240px;
    overflow-y: auto;
    transition: height 200ms;
    @starting-style {
      height: 0;
    }
  }`);
  await click("Toggle docs");
  await expect.element(getNav("Docs")).not.toBeInTheDocument();
  await click("Previous docs");
  await click("Toggle docs");
  const nav = getNav("Docs").element();
  const link = getLink("Docs", "Page 24");
  await expect.element(link).toBeInViewport();
  await expect.poll(() => nav.clientHeight).toBe(240);
  await flushFrames();
  expect(Math.abs(getMiddle(link.element()) - getMiddle(nav))).toBeLessThan(1);
});

test("shows the current link of a navigation that replaces a scrolled one", async () => {
  await expect.element(getLink("Docs", "Page 28")).toBeInViewport();
  await click("Replace docs");
  await expect.element(getLink("Docs", "Page 2")).toBeInViewport();
});

test("shows the current link in a section that the person closed before", async () => {
  const button = getNav("Lazy").getByRole("button", { name: "Components" });
  await button.click();
  await expect.element(getLink("Lazy", "Component 1")).toBeVisible();
  await button.click();
  await expect.element(getLink("Lazy", "Component 1")).not.toBeInTheDocument();
  await click("Last component of Lazy");
  await expect.element(getLink("Lazy", "Component 25")).toBeInViewport();
});

for (const label of ["Closed", "Unmounted", "Marked", "Late"]) {
  test(`keeps the button of a section that the person opens in view (${label})`, async () => {
    const nav = getNav(label);
    const button = nav.getByRole("button", { name: "Components" });
    const open = async () => {
      await button.click();
      await expect.element(getLink(label, "Component 1")).toBeVisible();
      // The section grows while it opens, which would let the list scroll.
      await expect
        .poll(() => nav.element().getAnimations({ subtree: true }).length)
        .toBe(0);
      await flushFrames();
      await expect.element(button).toBeInViewport();
      expect(nav.element().parentElement?.scrollTop).toBe(0);
    };
    await open();
    await button.click();
    await expect.element(button).toHaveAttribute("aria-expanded", "false");
    await open();
  });
}

test("keeps the button of a section that the person opens in view when it closes the current section", async () => {
  const nav = getNav("Areas");
  const button = nav.getByRole("button", { name: "Area 12" });
  await button.click();
  await expect
    .element(nav.getByRole("button", { name: "Area 1", exact: true }))
    .toHaveAttribute("aria-current", "true");
  await expect
    .poll(() => nav.element().getAnimations({ subtree: true }).length)
    .toBe(0);
  // Nothing shows that the list won't scroll. It would scroll by the next
  // frame.
  await flushFrames();
  await expect.element(button).toBeInViewport();
});

test("shows the open section that becomes current when the last page goes away", async () => {
  await click("Delete page");
  const button = getNav("Tree").getByRole("button", { name: "Parent page" });
  await expect.element(button).toHaveAttribute("aria-current", "page");
  await expect.element(button).toBeInViewport();
});

// The page can change while the focus stays on the button of a section, such as
// with the Back button of the browser.
for (const { list, name, label } of [
  { list: "Lazy", name: "Recipes", label: "another section" },
  { list: "Plain", name: "Components", label: "the section of the link" },
]) {
  test(`shows the new current link while the focus is on the button of ${label}`, async () => {
    const nav = getNav(list).element();
    const button = getNav(list).getByRole("button", { name });
    await button.click();
    await expect.element(getLink(list, "Guide 28")).not.toBeInTheDocument();
    await expect
      .poll(() => nav.getAnimations({ subtree: true }).length)
      .toBe(0);
    // The end of the list would show the link without a scroll.
    nav.parentElement?.scrollTo({ top: 0, behavior: "instant" });
    const last = page.getByRole("button", {
      name: `Last component of ${list}`,
    });
    // Unlike a click of the person, the event doesn't move the focus.
    last.element().dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.element(getLink(list, "Component 25")).toBeInViewport();
    await expect.element(button).toHaveFocus();
  });
}

for (const label of ["drawer", "lazy drawer"]) {
  test(`shows the current link in a ${label} that focuses the button of its section`, async () => {
    await click(`Open ${label}`);
    const nav = `Pages of ${label}`;
    const button = getNav(nav).getByRole("button", { name: "Pages" });
    await expect.element(button).toHaveFocus();
    await expect.element(getLink(nav, "Page 28")).toBeInViewport();
  });
}

test("shows the current row in a current section without addresses", async () => {
  const row = getNav("Views").getByRole("button", { name: "Folder 28" });
  await expect.poll(() => isInList("Views", row.element())).toBe(true);
});

test("shows the button of the current section that closes before the navigation shows", async () => {
  const button = getNav("Saved areas").getByRole("button", { name: "Area 12" });
  await expect.element(button).toHaveAttribute("aria-current", "true");
  await expect.poll(() => isInList("Saved areas", button.element())).toBe(true);
});

for (const { action, name } of [
  { action: "Last chat", name: "New chat" },
  { action: "Add chat", name: "Added chat" },
]) {
  test(`shows the new current row in a section that the person opened (${action})`, async () => {
    const nav = getNav("Chats");
    await nav.getByRole("button", { name: "All chats" }).click();
    const row = nav.getByRole("button", { name }).last();
    await expect.element(nav.getByText("New chat").first()).toBeVisible();
    await click(action);
    await expect.element(row).toHaveAttribute("aria-current", "page");
    // The section still opens, so the list reaches its end only after that.
    await expect
      .poll(() => nav.element().getAnimations({ subtree: true }).length)
      .toBe(0);
    await expect.element(row).toBeInViewport({ ratio: 1 });
  });
}

for (const { label, role } of [
  { label: "Favorites", role: "link" },
  { label: "Shortcuts", role: "button" },
]) {
  test(`keeps the list still when another ${role} of the page is in view`, async () => {
    const nav = getNav(label);
    const row = nav
      .getByRole("list", { name: "Favorite pages" })
      .getByRole(role, { name: "Page 25" });
    await row.click();
    await expect.element(row).toHaveAttribute("aria-current", "page");
    // Nothing shows that the list won't scroll. It would scroll by the next
    // frame.
    await flushFrames();
    await expect.element(row).toBeInViewport();
    expect(nav.element().parentElement?.scrollTop).toBe(0);
  });
}

test("scrolls no container with the main content", async () => {
  await expect.element(getLink("Docs", "Page 28")).toBeInViewport();
  expect(getNav("App pages").element().parentElement?.scrollTop).toBe(0);
});

test("keeps the list still with scrollToCurrent set to false", async () => {
  await expect.element(getLink("Docs", "Page 28")).toBeInViewport();
  expect(getNav("Still").element().parentElement?.scrollTop).toBe(0);
});

test("keeps a list that scrolled before the navigation hydrates", async () => {
  // React 18 logs an error for each layout effect on the server.
  const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const container = document.createElement("div");
  container.innerHTML = renderToString(createElement(HydratedDocs));
  consoleError.mockRestore();
  document.body.prepend(container);
  onTestFinished(() => container.remove());
  const list = container.querySelector("nav")?.parentElement;
  list?.scrollTo({ top: 100, behavior: "instant" });
  await new Promise<void>((resolve) => {
    const element = createElement(HydratedDocs, { onHydrate: resolve });
    const root = hydrateRoot(container, element);
    onTestFinished(() => root.unmount());
  });
  // Nothing shows that the list won't scroll. It would scroll by the next
  // frame.
  await flushFrames();
  expect(list?.scrollTop).toBe(100);
  await page.elementLocator(container).getByText("First docs").click();
  await expect.poll(() => list?.scrollTop).toBeLessThan(100);
});
