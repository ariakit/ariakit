import { beforeEach, describe, expect, test } from "vitest";
import { cdp, page } from "vitest/browser";
import type { Locator } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hideShelves } from "./renderer.test-helper.ts";

beforeEach(hideShelves);

function scrollToAsyncItems(scroller: Locator) {
  const element = scroller.element();
  element.scrollTop = 2000;
  element.dispatchEvent(new Event("scroll"));
}

// https://github.com/ariakit/ariakit/issues/3913
test("updates items when an initially empty scroller gains overflow", async () => {
  const scroller = page.getByRole("listbox", { name: "Async items" });

  await page.getByRole("button", { name: "Connect scroll element" }).click();
  // The empty renderer connects the explicit ref in passive effects, but
  // exposes no rendered item that can signal when those effects finish.
  await flushFrames();
  await page.getByRole("button", { name: "Load async items" }).click();
  await expect
    .element(scroller.getByRole("option", { name: "Async item 1" }))
    .toBeVisible();
  scrollToAsyncItems(scroller);

  await expect
    .element(page.getByRole("status", { name: "Async scroll status" }))
    .toHaveTextContent("Scroll observed: yes");
  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3913
test("disables viewport updates when the scroll element is null", async () => {
  const scroller = page.getByRole("listbox", { name: "Async items" });

  await page.getByRole("button", { name: "Connect scroll element" }).click();
  // The empty renderer connects the explicit ref in passive effects, but
  // exposes no rendered item that can signal when those effects finish.
  await flushFrames();
  await page.getByRole("button", { name: "Load async items" }).click();
  scrollToAsyncItems(scroller);
  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toBeVisible();

  await page
    .getByRole("button", {
      name: "Disable scroll element and double item size",
    })
    .click();
  // Disabling viewport updates intentionally leaves the rendered window
  // unchanged, so wait through the passive update before asserting that absence
  // of change.
  await flushFrames();

  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toHaveLength(1);
  await expect
    .element(scroller.getByRole("option", { name: "Async item 26" }))
    .toHaveLength(0);
});

// https://github.com/ariakit/ariakit/issues/3913
test("disables viewport updates when a scroll element ref resolves to null", async () => {
  const scroller = page.getByRole("listbox", { name: "Async items" });

  await page.getByRole("button", { name: "Connect scroll element" }).click();
  // The empty renderer connects the explicit ref in passive effects, but
  // exposes no rendered item that can signal when those effects finish.
  await flushFrames();
  await page.getByRole("button", { name: "Load async items" }).click();
  scrollToAsyncItems(scroller);
  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toBeVisible();

  await page
    .getByRole("button", {
      name: "Disconnect scroll element and double item size",
    })
    .click();
  // Disconnecting viewport updates intentionally leaves the rendered window
  // unchanged, so wait through the passive update before asserting that absence
  // of change.
  await flushFrames();

  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toHaveLength(1);
  await expect
    .element(scroller.getByRole("option", { name: "Async item 26" }))
    .toHaveLength(0);
});

// https://github.com/ariakit/ariakit/pull/6806#discussion_r3633347050
test("auto-detects the scroller for omitted nested renderers", async () => {
  const scroller = page.getByRole("listbox", { name: "Nested auto items" });

  await expect
    .element(scroller.getByRole("option", { name: "Async item 1" }))
    .toBeVisible();
  scrollToAsyncItems(scroller);

  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/6806#discussion_r3633348139
test("accepts a direct scroll element with a current property", async () => {
  const scroller = page.getByRole("listbox", { name: "Direct element items" });

  await expect
    .element(scroller.getByRole("option", { name: "Async item 1" }))
    .toBeVisible();
  await page.getByRole("button", { name: "Use direct scroll element" }).click();
  // The renderer accepts the direct element in passive effects, but the
  // rendered window stays unchanged until the subsequent scroll.
  await flushFrames();
  scrollToAsyncItems(scroller);

  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/6806#discussion_r3633901198
test("resolves an ancestor ref after the initial commit", async () => {
  const scroller = page.getByRole("listbox", { name: "Initial ref items" });

  await expect
    .element(scroller.getByRole("option", { name: "Async item 1" }))
    .toBeVisible();
  scrollToAsyncItems(scroller);

  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toBeVisible();
});

// https://github.com/ariakit/ariakit/pull/6806#discussion_r3635028432
test("revalidates an inherited scroll target before passive updates", async () => {
  const scroller = page.getByRole("listbox", {
    name: "Inherited target items",
  });
  const mountedItems = page.getByRole("status", {
    name: "Inherited target mounts",
  });

  await expect
    .element(scroller.getByRole("option", { name: "Async item 1" }))
    .toBeVisible();
  scrollToAsyncItems(scroller);
  await expect
    .element(scroller.getByRole("option", { name: "Async item 51" }))
    .toBeVisible();

  await page
    .getByRole("button", { name: "Clear inherited target mount log" })
    .click();
  await expect.element(mountedItems).toHaveTextContent("Mounted items: none");
  await page
    .getByRole("button", {
      name: "Use inner scroll element and update child class",
    })
    .click();

  await expect.element(mountedItems).toMatchTextContent(/Async item 2(?:,|$)/);
  await expect
    .element(mountedItems)
    .not.toMatchTextContent(/Async item 49(?:,|$)/);

  await page
    .getByRole("button", { name: "Clear inherited target mount log" })
    .click();
  await expect.element(mountedItems).toHaveTextContent("Mounted items: none");
  await page
    .getByRole("button", {
      name: "Use outer scroll element and increase overscan",
    })
    .click();

  await expect.element(mountedItems).toMatchTextContent(/Async item 51(?:,|$)/);
  await expect
    .element(mountedItems)
    .not.toMatchTextContent(/Async item 5(?:,|$)/);
});

for (const renderer of ["ComboboxRenderer", "SelectRenderer"]) {
  describe(renderer, () => {
    beforeEach(async () => {
      if (renderer === "SelectRenderer") {
        await page.getByRole("button", { name: "Use SelectRenderer" }).click();
      }
    });

    // https://github.com/ariakit/ariakit/pull/6806#discussion_r3635526619
    test("releases the explicit scroll target in automatic mode", async () => {
      const status = page.getByRole("status", {
        name: "Controller lifetime status",
      });
      await expect
        .element(status)
        .toMatchTextContent("Explicit target ready: yes");

      await page
        .getByRole("button", { name: "Use automatic scroll element" })
        .click();
      for (let revision = 1; revision <= 6; revision += 1) {
        await page
          .getByRole("button", { name: "Rerender lifetime probe" })
          .click();
        await expect
          .element(status)
          .toMatchTextContent(`Revision: ${revision}`);
      }

      await cdp().send("HeapProfiler.collectGarbage");
      await page
        .getByRole("button", { name: "Check released scroll element" })
        .click();

      await expect.element(status).toMatchTextContent("Released: yes");
    });

    // https://github.com/ariakit/ariakit/issues/6301
    test("sets sequential option positions across groups and leaves", async () => {
      await page.getByRole("combobox", { name: "Fruit" }).click();

      const options = ["Lemon", "Lime", "Orange", "Apple", "Banana"];
      for (const [index, name] of options.entries()) {
        const option = page.getByRole("option", { name });
        await expect.element(option).toHaveAttribute("aria-setsize", "5");
        await expect
          .element(option)
          .toHaveAttribute("aria-posinset", `${index + 1}`);
      }
    });

    // https://github.com/ariakit/ariakit/pull/6806#discussion_r3633347050
    test("forwards horizontal orientation to the item layout", async () => {
      await page.getByRole("combobox", { name: "Favorite fruit" }).click();

      // Horizontal orientation lays items out along the x-axis: the renderer
      // offsets each item by `left` and keeps a shared `top` of 0. The last
      // option "Cherry" (index 2) lands at `itemSize * 2 = 192px`; asserting
      // the last item keeps the check robust because it stays rendered as a
      // persistent index even when virtualization trims middle items. Before
      // the fix, the dropped `orientation` prop fell back to vertical,
      // offsetting by `top` instead.
      await expect
        .element(page.getByRole("option", { name: "Cherry" }))
        .toHaveStyle({ left: "192px", top: "0px" });
    });
  });
}

// https://github.com/ariakit/ariakit/pull/6832
test("renders every selected value when options share a value", async () => {
  const listbox = page.getByRole("listbox", {
    name: "Duplicate selected values",
  });
  await expect
    .element(listbox.getByRole("option", { name: "Selected Banana" }))
    .toBeInTheDocument();
  await expect
    .element(listbox.getByRole("option", { name: "Later duplicate Banana" }))
    .not.toBeInTheDocument();
});
