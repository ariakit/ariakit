import { expect, test, beforeEach } from "vitest";
import { page, userEvent, commands } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import {
  expectPopupCentered,
  waitPastSlide,
} from "#app/test-utils/browser/popover.ts";
import { SKIP_TIMEOUT } from "#app/test-utils/browser/tooltip.ts";

beforeEach(() => page.viewport(1280, 1000));

// https://github.com/ariakit/ariakit/issues/8089
test("slides the shared popup to the next anchor", async () => {
  const section = page.getByRole("region", { name: "Slide" });
  const one = section.getByRole("button", { name: "One" });
  const two = section.getByRole("button", { name: "Two" });
  await hoverOver(one);
  const tooltip = page.getByRole("tooltip", { name: "One tooltip" });
  await expect.element(tooltip).toBeVisible();
  await waitPastSlide();
  // The popup opens in place.
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
  await two.hover();
  const next = page.getByRole("tooltip", { name: "Two tooltip" });
  await expect.element(next).toBeVisible();
  await expect
    .element(section.getByRole("status"))
    .not.toHaveTextContent("Slides: 0");
  // The anchors share one popup, which ends centered over the new anchor.
  await expect.element(page.getByRole("tooltip")).toHaveLength(1);
  await expectPopupCentered(next, two, "x");
});

test("opens in place again at another anchor", async () => {
  const section = page.getByRole("region", { name: "Slide" });
  await hoverOver(section.getByRole("button", { name: "One" }));
  await expect
    .element(page.getByRole("tooltip", { name: "One tooltip" }))
    .toBeVisible();
  // A corner of the page is clear of the tooltip, so the move doesn't scroll
  // the page under the open tooltip.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .element(page.getByRole("tooltip", { name: "One tooltip" }))
    .not.toBeInTheDocument();
  // The next tooltip must open after its show delay, as a new tooltip, so the
  // pointer waits until the previous one is no longer active. The hidden check
  // above already waited for the popup to close.
  await new Promise((resolve) => setTimeout(resolve, SKIP_TIMEOUT));
  await hoverOver(section.getByRole("button", { name: "Three" }));
  await expect
    .element(page.getByRole("tooltip", { name: "Three tooltip" }))
    .toBeVisible();
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
});

// The Scroll section keeps the default unmountOnHide, so its popup mounts again
// each time it opens.
test("opens in place again after the popup unmounts", async () => {
  const section = page.getByRole("region", { name: "Scroll" });
  const list = section.getByRole("group", { name: "Scroll list" });
  await hoverOver(list.getByRole("button", { name: "Item 1" }));
  await expect
    .element(page.getByRole("tooltip", { name: "Item 1 tooltip" }))
    .toBeVisible();
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
  // A corner of the page is clear of the tooltip, so the move doesn't scroll
  // the page under the open tooltip.
  await userEvent.pointer({ coords: { x: 0, y: 0 } });
  await expect
    .element(
      page.getByRole("tooltip", {
        name: "Item 1 tooltip",
        includeHidden: true,
      }),
    )
    .toHaveLength(0);
  // The next tooltip must open after its show delay, as a new tooltip, so the
  // pointer waits until the previous one is no longer active. The count check
  // above already waited for the popup to unmount.
  await new Promise((resolve) => setTimeout(resolve, SKIP_TIMEOUT));
  await hoverOver(list.getByRole("button", { name: "Item 3" }));
  await expect
    .element(page.getByRole("tooltip", { name: "Item 3 tooltip" }))
    .toBeVisible();
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
});

// Without the popup's own enter animation, Ariakit adds data-enter in the same
// update as data-open when a popup that stays mounted reopens, which can
// let it slide from its previous anchor. The first open still waits for the
// popup to be in place, and a move between anchors still slides.
test("opens in place without the popup motion", async () => {
  const section = page.getByRole("region", { name: "No popup motion" });
  await hoverOver(section.getByRole("button", { name: "One" }));
  await expect
    .element(page.getByRole("tooltip", { name: "One tooltip" }))
    .toBeVisible();
  // The class removes the motion of the popup.
  await expect
    .element(page.getByRole("tooltip", { name: "One tooltip" }))
    .toHaveStyle("transition-property: none");
  await waitPastSlide();
  await expect
    .element(section.getByRole("status"))
    .toHaveTextContent("Slides: 0");
  await section.getByRole("button", { name: "Two" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Two tooltip" }))
    .toBeVisible();
  await expect
    .element(section.getByRole("status"))
    .not.toHaveTextContent("Slides: 0");
});

test("keeps the popup next to its anchor while a container scrolls", async () => {
  for (const name of ["Scroll", "Scroll without slide"]) {
    const section = page.getByRole("region", { name });
    const list = section.getByRole("group", { name: `${name} list` });
    const item = list.getByRole("button", { name: "Item 2" });
    // Keyboard focus keeps the tooltip open while the list scrolls under the
    // pointer.
    item.element().focus();
    await userEvent.tab({ shift: true });
    await userEvent.tab();
    const tooltip = page.getByRole("tooltip", { name: "Item 2 tooltip" });
    await expect.element(tooltip).toBeVisible();
    // The pointer rests on the padding of the list, off the other anchors.
    await list.hover({ position: { x: 2, y: 2 } });
    await commands.wheel(0, 24);
    await expect.poll(() => list.element().scrollTop).toBeGreaterThan(0);
    await expectPopupCentered(tooltip, item, "y");
    // With the slide, the popup trails its anchor while the list scrolls.
    if (name === "Scroll without slide") {
      await waitPastSlide();
      await expect
        .element(section.getByRole("status"))
        .toHaveTextContent("Slides: 0");
    }
    await userEvent.keyboard("{Escape}");
    await expect.element(tooltip).not.toBeInTheDocument();
  }
});
