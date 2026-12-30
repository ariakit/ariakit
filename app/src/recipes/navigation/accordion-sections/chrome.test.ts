import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { addStyle } from "#app/test-utils/browser.ts";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("fills the sidebar with the open section and scrolls its links", async () => {
  await page.viewport(1024, 420);
  const nav = page.getByRole("navigation", { name: "Site" });
  const guides = nav.getByRole("button", { name: "Guides" });
  const navBox = getBox(nav);
  // The closed sections sit at the end of the sidebar, below the open one.
  await expect
    .poll(() => {
      const box = getBox(guides);

      return Math.round(box.bottom - navBox.bottom);
    })
    .toBe(0);
  // The open section is shorter than its links, so it scrolls them while the
  // page and the sidebar stay put.
  const tabs = nav.getByRole("link", { name: "Tabs" });
  await expect.element(tabs).not.toBeInViewport();
  tabs.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(tabs).toBeInViewport();
  await expect.element(guides).toBeInViewport();
  await expect
    .element(nav.getByRole("button", { name: "Components" }))
    .toBeInViewport();
});

test("shows the new bar at once when the old one is scrolled out of the section", async () => {
  await page.viewport(1024, 420);
  const nav = page.getByRole("navigation", { name: "Site" });
  const tabs = nav.getByRole("link", { name: "Tabs" });
  const button = nav.getByRole("link", { name: "Button" });
  tabs.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await tabs.click();
  await expect.element(tabs).toHaveAttribute("aria-current", "page");
  await expect.element(tabs.getByCss(".ui-bar")).toBeVisible();
  // The travel time is a custom property. A long one would keep a travel on its
  // way while the test reads the bars.
  addStyle(":root { --glider-duration: 30s; }");
  // The section scrolls the bar of Tabs out of view. A bar that traveled from
  // there would fly over the section buttons.
  button.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(tabs).not.toBeInViewport();
  await button.click();
  await expect.element(button).toHaveAttribute("aria-current", "page");
  await expect.element(button.getByCss(".ui-bar")).toBeVisible();
  await expect.element(nav).not.toHaveAttribute("data-bar-traveling");
});

// https://github.com/ariakit/ariakit/pull/8454#discussion_r4575739534
test("ends the travel when the section scrolls the new bar out of view", async () => {
  await page.viewport(1024, 420);
  // The travel time is a custom property. A long one keeps the bar on its way
  // while the section scrolls.
  addStyle(":root { --glider-duration: 30s; }");
  const nav = page.getByRole("navigation", { name: "Site" });
  const button = nav.getByRole("link", { name: "Button" });
  button.element().scrollIntoView({ block: "nearest", inline: "nearest" });
  await button.click();
  await expect.element(button).toHaveAttribute("aria-current", "page");
  await expect.element(nav).toHaveAttribute("data-bar-traveling");
  // The last link of the section scrolls the section to its end, which hides
  // the first link and its bar.
  nav
    .getByRole("link", { name: "Tabs" })
    .element()
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  await expect.element(button).not.toBeInViewport();
  await expect.element(nav).not.toHaveAttribute("data-bar-traveling");
});

test("scrolls the page once the open section reaches its end", async () => {
  await page.viewport(1024, 420);
  const nav = page.getByRole("navigation", { name: "Site" });
  const link = nav.getByRole("link", { name: "Combobox" });
  const box = getBox(link);

  await userEvent.pointer({
    coords: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  });
  const getPageScroll = () => window.scrollY;
  // The first wheel scrolls the section to its end, so later ones overscroll it
  // and chain to the page.
  await expect
    .poll(async () => {
      await commands.wheel(0, 200);
      return getPageScroll();
    })
    .toBeGreaterThan(0);
});

test("opens one section at a time", async () => {
  const nav = page.getByRole("navigation", { name: "Site" });
  await expect
    .element(nav.getByRole("button", { name: "Components" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect
    .element(nav.getByRole("button", { name: "Examples" }))
    .toHaveAttribute("aria-expanded", "false");
  await nav.getByRole("button", { name: "Examples" }).click();
  await expect
    .element(nav.getByRole("button", { name: "Examples" }))
    .toHaveAttribute("aria-expanded", "true");
  await expect
    .element(nav.getByRole("button", { name: "Components" }))
    .toHaveAttribute("aria-expanded", "false");
  await expect
    .element(nav.getByRole("link", { name: "Skeleton" }))
    .toBeVisible();
  await nav.getByRole("button", { name: "Examples" }).click();
  await expect
    .element(nav.getByRole("button", { name: "Examples" }))
    .toHaveAttribute("aria-expanded", "false");
});

test("names a link by its label and describes it by its count", async () => {
  const nav = page.getByRole("navigation", { name: "Site" });
  const link = nav.getByRole("link", { name: "Combobox" });
  await expect.element(link).toHaveAttribute("aria-current", "page");
  await expect.element(link).toHaveAccessibleDescription("12 examples");
  await nav.getByRole("link", { name: "Dialog" }).click();
  await expect
    .element(nav.getByRole("link", { name: "Dialog" }))
    .toHaveAttribute("aria-current", "page");
  await expect
    .element(page.getByRole("heading", { name: "Dialog" }))
    .toBeInTheDocument();
});
