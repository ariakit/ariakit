import { beforeEach, describe, expect, onTestFinished, test } from "vitest";
import type { Locator } from "vitest/browser";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { hideShelves, isReact18 } from "./renderer.test-helper.ts";

beforeEach(hideShelves);

function observeScroll(list: Locator) {
  const element = list.element();
  return {
    start: new Promise<void>((resolve) => {
      element.addEventListener("scroll", () => resolve(), { once: true });
    }),
    end: new Promise<void>((resolve) => {
      if (Reflect.has(element, "onscrollend")) {
        element.addEventListener("scrollend", () => resolve(), { once: true });
      } else {
        let timeout = 0;
        const onScroll = () => {
          clearTimeout(timeout);
          // Cross the renderer's 100 ms idle correction and any resulting
          // scroll before a negative viewport assertion can pass.
          timeout = window.setTimeout(() => {
            element.removeEventListener("scroll", onScroll);
            resolve();
          }, 200);
        };
        element.addEventListener("scroll", onScroll);
      }
    }),
  };
}

// Keep native smooth scrolling but simulate engines without scrollend, such as
// Safari before 26.2. Restore the API between tests in this frame.
function disableScrollEnd() {
  for (const target of [window, document, document.documentElement]) {
    let prototype: object | null = target;
    while (prototype) {
      const owner = prototype;
      const descriptor = Object.getOwnPropertyDescriptor(owner, "onscrollend");
      if (descriptor && Reflect.deleteProperty(owner, "onscrollend")) {
        onTestFinished(() => {
          Object.defineProperty(owner, "onscrollend", descriptor);
        });
      }
      prototype = Object.getPrototypeOf(owner);
    }
  }
  const stop = (event: Event) => event.stopImmediatePropagation();
  window.addEventListener("scrollend", stop, true);
  onTestFinished(() => window.removeEventListener("scrollend", stop, true));
}

for (const scrollEnd of [true, false]) {
  for (const renderer of ["ComboboxRenderer", "SelectRenderer"]) {
    describe(`${renderer} ${scrollEnd ? "with" : "without"} scrollend`, () => {
      beforeEach(async () => {
        if (!scrollEnd) disableScrollEnd();
        if (renderer === "SelectRenderer") {
          await page
            .getByRole("button", { name: "Use SelectRenderer" })
            .click();
        }
      });

      // https://github.com/ariakit/ariakit/pull/7837#discussion_r4240176403
      // React 18 selects the item but never starts the opening scroll.
      test.skipIf(isReact18)(
        "keeps a far selected item in view on open with smooth scrolling",
        async () => {
          const select = page.getByRole("combobox", { name: "Smooth country" });
          select.element().focus();
          await userEvent.keyboard("u");
          await expect.element(select).toHaveTextContent("Uganda");
          // The popup is hidden before opening, so its accessible name is not
          // available yet. Observe its scroll before the first presentation.
          const scroll = observeScroll(page.getByCss(".smooth-popover"));
          await select.click();
          const list = page.getByRole("listbox", { name: "Smooth country" });
          await expect.element(list).not.toHaveAttribute("data-placing");
          const uganda = page.getByRole("option", { name: "Uganda" });
          await expect.element(uganda).toHaveAttribute("data-active-item");
          await scroll.end;
          // Opening scroll completion precedes the final renderer measurements.
          await flushFrames();
          await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
        },
      );

      // The renderers differ only when the popup opens on a selected item, as
      // browser.test.ts describes, so the other tests run with ComboboxRenderer
      // only.
      if (renderer === "ComboboxRenderer") {
        // https://github.com/ariakit/ariakit/issues/7767
        test("keeps a far typeahead move in view after smooth scrolling", async () => {
          await page.getByRole("combobox", { name: "Smooth country" }).click();
          const list = page.getByRole("listbox", { name: "Smooth country" });
          await expect.element(list).not.toHaveAttribute("data-placing");
          await expect.element(list).toHaveStyle("scroll-behavior: smooth");

          // Register before the key so even a short animation has an observer.
          const scroll = observeScroll(list);
          await userEvent.keyboard("u");
          const uganda = page.getByRole("option", { name: "Uganda" });
          await expect.element(uganda).toHaveAttribute("data-active-item");
          await scroll.end;
          // The last scroll frame renders items, then their measurements commit
          // on the next frame. Neither step has a separate visible state.
          await flushFrames();
          await expect.element(uganda).toBeInViewport({ ratio: 0.9 });
        });

        test("keeps a far upward move in view after smooth scrolling", async () => {
          await page.getByRole("combobox", { name: "Smooth country" }).click();
          const list = page.getByRole("listbox", { name: "Smooth country" });
          await expect.element(list).not.toHaveAttribute("data-placing");
          const down = observeScroll(list);
          await userEvent.keyboard("{End}");
          await expect
            .element(page.getByRole("option", { name: "Zambia" }))
            .toHaveAttribute("data-active-item");
          await down.end;
          // The final scroll frame must render and measure before moving
          // upward.
          await flushFrames();

          const up = observeScroll(list);
          await userEvent.keyboard("d");
          const denmark = page.getByRole("option", { name: "Denmark" });
          await expect.element(denmark).toHaveAttribute("data-active-item");
          await up.end;
          // Scroll completion precedes the final renderer measurements.
          await flushFrames();
          await expect.element(denmark).toBeInViewport({ ratio: 0.9 });
        });

        test("honors a newer keyboard move during smooth scrolling", async () => {
          await page.getByRole("combobox", { name: "Smooth country" }).click();
          const list = page.getByRole("listbox", { name: "Smooth country" });
          await expect.element(list).not.toHaveAttribute("data-placing");
          const scroll = observeScroll(list);
          await userEvent.keyboard("u");
          await scroll.start;
          await userEvent.keyboard("{Home}");
          const argentina = page.getByRole("option", { name: "Argentina" });
          await expect.element(argentina).toHaveAttribute("data-active-item");
          await scroll.end;
          // The superseded move must finish its final render and measurements.
          await flushFrames();
          await expect.element(argentina).toBeInViewport({ ratio: 0.9 });
        });

        // https://github.com/ariakit/ariakit/pull/7837#discussion_r4239950657
        test("keeps a repeated move in view after a wheel scroll", async () => {
          await page.getByRole("combobox", { name: "Smooth country" }).click();
          const list = page.getByRole("listbox", { name: "Smooth country" });
          await expect.element(list).not.toHaveAttribute("data-placing");
          const down = observeScroll(list);
          await userEvent.keyboard("{End}");
          const zambia = page.getByRole("option", { name: "Zambia" });
          await expect.element(zambia).toHaveAttribute("data-active-item");
          await down.end;
          // The first scrollend corrects the estimated scroll offset. Its
          // scroll renders and measures the last rows, which can move the
          // anchor again. Wait until both the offset and list height settle
          // before the wheel.
          const element = list.element();
          await expect
            .poll(async () => {
              const { scrollHeight, scrollTop } = element;
              await flushFrames();
              return (
                element.scrollHeight === scrollHeight &&
                element.scrollTop === scrollTop
              );
            })
            .toBe(true);
          await expect.element(zambia).toBeInViewport({ ratio: 0.9 });

          const up = observeScroll(list);
          // A real wheel needs the pointer over the list, where it can change
          // the active item. Send the wheel event and scroll to the top
          // instead.
          element.dispatchEvent(new Event("wheel", { bubbles: true }));
          element.scrollTo({ top: 0, behavior: "instant" });
          await up.end;
          // The newly visible rows must be measured before the next move.
          await flushFrames();
          await expect.element(zambia).toHaveAttribute("data-active-item");
          await expect.element(zambia).not.toBeInViewport();

          const again = observeScroll(list);
          await userEvent.keyboard("{End}");
          await again.end;
          // Scroll completion precedes the final renderer measurements.
          await flushFrames();
          await expect.element(zambia).toHaveAttribute("data-active-item");
          await expect.element(zambia).toBeInViewport({ ratio: 0.9 });
        });

        for (const gesture of ["wheel", "pointerdown"]) {
          // https://github.com/ariakit/ariakit/pull/7837#discussion_r4240176525
          test(`lets ${gesture} interrupt smooth scrolling`, async () => {
            await page
              .getByRole("combobox", { name: "Smooth country" })
              .click();
            const list = page.getByRole("listbox", { name: "Smooth country" });
            await expect.element(list).not.toHaveAttribute("data-placing");
            const scroll = observeScroll(list);
            // Native touch input and scrollbars differ across desktop projects.
            // Send the gesture and its scroll without changing the active item.
            const element = list.element();
            // Interrupt on the first frame so the animation does not advance
            // far enough to scroll past the first rows.
            // https://github.com/ariakit/ariakit/pull/7837#discussion_r4240461335
            const interrupt = () => {
              element.dispatchEvent(new Event(gesture, { bubbles: true }));
              element.scrollTo({ top: 0, behavior: "instant" });
            };
            element.addEventListener("scroll", interrupt, { once: true });
            await userEvent.keyboard("u");
            const uganda = page.getByRole("option", { name: "Uganda" });
            await expect.element(uganda).toHaveAttribute("data-active-item");
            await scroll.end;
            // A late measurement could reveal the item again, so cross its
            // frames before asserting that the item stays outside the viewport.
            await flushFrames();
            await expect.element(uganda).toHaveAttribute("data-active-item");
            await expect.element(uganda).not.toBeInViewport();
            // A stale correction can move the first rows away without fully
            // revealing Uganda. Check both ends of the interrupted move.
            await expect
              .element(page.getByRole("option", { name: "Brazil" }))
              .toBeInViewport({ ratio: 0.9 });
          });
        }

        test("does not turn an already visible keyboard target into a later scroll correction", async () => {
          await page.getByRole("combobox", { name: "Smooth country" }).click();
          const list = page.getByRole("listbox", { name: "Smooth country" });
          await expect.element(list).not.toHaveAttribute("data-placing");
          await userEvent.keyboard("{Home}");
          const argentina = page.getByRole("option", { name: "Argentina" });
          await expect.element(argentina).toHaveAttribute("data-active-item");
          await expect.element(argentina).toBeInViewport({ ratio: 0.9 });

          const scroll = observeScroll(list);
          // This application scroll has no gesture that would release the
          // active item. The preceding no-op keyboard scroll must be finished.
          list.element().scrollTo({ top: 1000 });
          await scroll.end;
          // A stale correction could reveal the item during the final render
          // and measurement frames, after the native scrollend event.
          await flushFrames();
          await expect.element(argentina).not.toBeInViewport();
          expect(list.element().scrollTop).toBeGreaterThan(0);
        });
      }
    });
  }
}
