import { expect, test } from "vitest";
import { page } from "vitest/browser";

function getScrollElement(name: string) {
  const panel = page.getByRole("tabpanel", { name }).element();
  if (name.startsWith("Default")) return panel;
  const scroller = name.startsWith("Child")
    ? panel.querySelector("div")
    : panel.parentElement;
  if (!scroller) {
    throw new Error("Missing scroll container");
  }
  return scroller;
}

function getScrollPosition(tab: string) {
  const scroller = getScrollElement(tab);
  return [scroller.scrollLeft, scroller.scrollTop];
}

async function scrollPanel(tab: string, x: number, y: number) {
  const scroller = getScrollElement(tab);
  // The panel saves its position on the scroll event. It can unmount on the
  // next click, before the browser delivers the event.
  await new Promise<void>((resolve) => {
    scroller.addEventListener("scroll", () => resolve(), { once: true });
    scroller.scrollTo(x, y);
  });
  expect(getScrollPosition(tab)).toEqual([x, y]);
}

for (const scrollElement of ["Default", "Child", "Parent"]) {
  const scrollX = scrollElement === "Parent" ? 0 : 5;
  const scrollY = 100;

  for (const restore of ["", "Unmount", "Single"]) {
    const name = `${scrollElement}${restore}`;
    const tabs = [`${name} 1`, `${name} 2`];

    for (const tab of tabs) {
      test(`Restore scroll on ${tab}`, async () => {
        const otherTab = tabs.find((t) => t !== tab);
        // Select the tab explicitly. A shared panel uses the selected tab's id
        // to mount a new scroller for each tab.
        await page.getByRole("tab", { name: otherTab }).click();
        await page.getByRole("tab", { name: tab }).click();
        await expect
          .element(page.getByRole("tabpanel", { name: tab }))
          .toBeVisible();

        await scrollPanel(tab, scrollX, scrollY);

        await page.getByRole("tab", { name: otherTab }).click();
        await expect
          .element(page.getByRole("tabpanel", { name: otherTab }))
          .toBeVisible();
        await expect
          .element(page.getByRole("tabpanel", { name: tab }))
          .not.toBeInTheDocument();
        await page.getByRole("tab", { name: tab }).click();
        await expect
          .element(page.getByRole("tabpanel", { name: tab }))
          .toBeVisible();

        await expect
          .poll(() => getScrollPosition(tab))
          .toEqual([scrollX, scrollY]);
      });
    }
  }

  for (const reset of ["Reset", "UnmountReset", "SingleReset"]) {
    const name = `${scrollElement}${reset}`;
    const tabs = [`${name} 1`, `${name} 2`];

    // The reset path doesn't read the tab id, so the first tab would repeat
    // what the second tab does when it switches away and back.
    for (const tab of tabs.slice(1)) {
      test(`Reset scroll on ${tab}`, async () => {
        await page.getByRole("tab", { name: tab }).click();
        await expect
          .element(page.getByRole("tabpanel", { name: tab }))
          .toBeVisible();

        await scrollPanel(tab, scrollX, scrollY);

        const otherTab = tabs.find((t) => t !== tab);
        await page.getByRole("tab", { name: otherTab }).click();
        await expect
          .element(page.getByRole("tabpanel", { name: otherTab }))
          .toBeVisible();
        await expect
          .element(page.getByRole("tabpanel", { name: tab }))
          .not.toBeInTheDocument();
        await page.getByRole("tab", { name: tab }).click();
        await expect
          .element(page.getByRole("tabpanel", { name: tab }))
          .toBeVisible();

        await expect.poll(() => getScrollPosition(tab)).toEqual([0, 0]);
      });
    }
  }
}
