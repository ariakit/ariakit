import { expect, test, onTestFinished, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";
import { recordScrollEvents } from "#app/test-utils/browser/scroll.ts";

// autoUpdate does not await the custom positioning callback, so each pass
// waiting for the failed measurement rejects in the browser.
async function failPositioning() {
  const message = "Could not measure the Actions menu";
  const rejections: unknown[] = [];
  function record(event: PromiseRejectionEvent) {
    rejections.push(event.reason);
    if (event.reason instanceof Error && event.reason.message === message) {
      event.preventDefault();
    }
  }

  // Vitest sends rejections handled by a listener to console.error. Only
  // silence the measurement errors we check here.
  const log = console.error;
  const spy = vi.spyOn(console, "error").mockImplementation((...args) => {
    const [event] = args;
    if (
      event instanceof PromiseRejectionEvent &&
      event.reason instanceof Error &&
      event.reason.message === message
    )
      return;
    log(...args);
  });
  window.addEventListener("unhandledrejection", record);
  onTestFinished(() => {
    window.removeEventListener("unhandledrejection", record);
    spy.mockRestore();
    for (const reason of rejections) expect(reason).toEqual(new Error(message));
  });
  await page.getByRole("button", { name: "Fail Actions positioning" }).click();
  await expect.poll(() => rejections.length).toBeGreaterThan(0);
}

// https://github.com/ariakit/ariakit/issues/7042
test("presents a focused item after its node is replaced", async () => {
  const menu = page.getByRole("menu", { name: "Replacement actions" });

  await page.getByRole("button", { name: "Show replacement actions" }).click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveAttribute("data-placing");

  menu.getByRole("menuitem", { name: "Action 1" }).element().focus();
  await userEvent.keyboard("{End}");
  await expect
    .element(menu.getByRole("menuitem", { name: "Action 30" }))
    .toHaveFocus();

  // Dispatching without a native click preserves the removed item as the
  // browser's focus provenance while React commits its replacement.
  page
    .getByRole("button", { name: "Replace focused action" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const replacement = menu.getByRole("menuitem", { name: "Action 30" });
  await expect.element(replacement).toHaveAttribute("data-active-item");
  await expect.element(replacement).toHaveFocus();

  page
    .getByRole("button", { name: "Finish replacement actions positioning" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(replacement).toHaveFocus();
  await expect.poll(() => menu.element().scrollTop).toBeGreaterThan(0);
});

// https://github.com/ariakit/ariakit/issues/7042
test("abandons a replaced item after focus leaves", async () => {
  const menu = page.getByRole("menu", { name: "Replacement actions" });

  await page.getByRole("button", { name: "Show replacement actions" }).click();
  menu.getByRole("menuitem", { name: "Action 1" }).element().focus();
  await userEvent.keyboard("{End}");
  const item = menu.getByRole("menuitem", { name: "Action 30" });
  await expect.element(item).toHaveFocus();

  item.element().blur();
  await expect.poll(() => document.activeElement?.tagName).toBe("BODY");
  page
    .getByRole("button", { name: "Replace focused action" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const replacement = menu.getByRole("menuitem", { name: "Action 30" });
  await expect.element(replacement).toHaveAttribute("data-active-item");

  page
    .getByRole("button", { name: "Finish replacement actions positioning" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(replacement).not.toHaveFocus();
  await expect.poll(() => menu.element().scrollTop).toBe(0);
});

// https://github.com/ariakit/ariakit/pull/7065#discussion_r3711847856
test("restores focus when a refocused item is replaced", async () => {
  const menu = page.getByRole("menu", { name: "Replacement actions" });

  await page.getByRole("button", { name: "Show replacement actions" }).click();
  menu.getByRole("menuitem", { name: "Action 1" }).element().focus();
  await userEvent.keyboard("{End}");
  const item = menu.getByRole("menuitem", { name: "Action 30" });
  await expect.element(item).toHaveFocus();
  await expect.element(menu).toHaveAttribute("data-placing");
  item.element().blur();
  await expect.poll(() => document.activeElement?.tagName).toBe("BODY");
  item.element().focus();
  await expect.element(item).toHaveFocus();

  page
    .getByRole("button", { name: "Replace focused action" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  const replacement = menu.getByRole("menuitem", { name: "Action 30" });

  page
    .getByRole("button", { name: "Finish replacement actions positioning" })
    .element()
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  await expect.element(replacement).toHaveFocus();
  await expect.poll(() => menu.element().scrollTop).toBeGreaterThan(0);
});

// A custom `updatePosition` that calls the supplied default and then keeps
// working owns the whole pass: the popup is only where it belongs once that
// callback returns. Publishing readiness when the inner default pass resolves
// lets a pending presentation scroll the page to an intermediate position.
// `data-placing` is pinned alongside the scroll because it is the state the
// presentation waits on, so a green scroll assertion would otherwise not
// distinguish "waited" from "had nothing to do".
// https://github.com/ariakit/ariakit/issues/7019
test("keeps the popup unplaced while a custom updatePosition is still working", async () => {
  const actionsButton = page.getByRole("button", { name: "Actions" });

  const menu = page.getByRole("menu", { name: "Actions" });
  const firstItem = page.getByRole("menuitem", { name: "Action 1" });
  const lastItem = page.getByRole("menuitem", { name: "Action 30" });

  window.scrollTo({ top: 700 });
  await expect.poll(() => window.scrollY).toBe(700);

  await actionsButton.click();
  await expect.element(menu).toBeVisible();
  // The default pass has written a transform by now, which is what brings the
  // menu under its button, so the callback is the only thing left to wait for.
  await expect.element(firstItem).toBeInViewport();
  // A popup that isn't placed doesn't take its initial focus, so focus staying
  // on the button is the user-facing half of the state the attribute mirrors.
  await expect.element(actionsButton).toHaveFocus();
  await expect.element(menu).toHaveAttribute("data-placing");
  await expect.element(lastItem).not.toBeInViewport();

  const scroll = await recordScrollEvents();
  await page
    .getByRole("button", { name: "Move to last Actions action" })
    .click();
  await expect.element(lastItem).toHaveAttribute("data-active-item");

  // There is no positive state for a presentation that is waiting, so wait
  // through the checkpoint where its scroll would have landed.
  await flushFrames();
  await expect.element(lastItem).not.toBeInViewport();
  expect(await scroll.events()).not.toContain("document");

  // The scroll the presentation held back lands once the pass is over. This
  // proves that half was deferred rather than dropped; it does not tell the two
  // worlds apart, because the unfixed one reaches the same offset earlier,
  // which is what the assertions before the release cover.
  await page
    .getByRole("button", { name: "Finish Actions positioning" })
    .click();
  await expect.element(menu).not.toHaveAttribute("data-placing");
  await expect.element(lastItem).toBeInViewport();
});

// A pass that fails has still ended, and when the supplied default already
// wrote a position the popup is somewhere real. Leaving it marked unplaced
// strands everything waiting on it: the items keep taking focus but the page
// never follows, so navigating past the fold walks focus onto items the user
// cannot see.
// https://github.com/ariakit/ariakit/pull/7032#discussion_r3702887246
test("publishes the popup as placed when a custom updatePosition fails after positioning it", async () => {
  const menu = page.getByRole("menu", { name: "Actions" });
  const firstItem = page.getByRole("menuitem", { name: "Action 1" });
  const lastItem = page.getByRole("menuitem", { name: "Action 30" });

  window.scrollTo({ top: 700 });
  await expect.poll(() => window.scrollY).toBe(700);

  await page.getByRole("button", { name: "Actions" }).click();
  await expect.element(menu).toBeVisible();
  await expect.element(firstItem).toBeInViewport();
  await expect.element(menu).toHaveAttribute("data-placing");

  await page
    .getByRole("button", { name: "Move to last Actions action" })
    .click();
  await expect.element(lastItem).toHaveAttribute("data-active-item");
  // Same checkpoint as the first test: a presentation that is waiting has no
  // positive state, so wait through where its scroll would have landed.
  await flushFrames();
  await expect.element(lastItem).not.toBeInViewport();

  await failPositioning();
  await expect.element(menu).not.toHaveAttribute("data-placing");
  await expect.element(lastItem).toBeInViewport();
});

// The other half of the same rule, and the only thing separating it from
// clearing the state on any failure: a pass that fails before it positions
// anything has nothing to move focus or scroll to, so the popup keeps waiting.
// https://github.com/ariakit/ariakit/pull/7032#discussion_r3702887246
test("keeps the popup unplaced when a custom updatePosition fails before positioning it", async () => {
  const menu = page.getByRole("menu", { name: "Actions" });

  await page.getByRole("button", { name: "Skip Actions positioning" }).click();
  await page.getByRole("button", { name: "Actions" }).click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveAttribute("data-placing");

  await failPositioning();
  // Staying unplaced has no positive state, so wait through the checkpoint
  // where the release would have landed.
  await flushFrames();
  await expect.element(menu).toHaveAttribute("data-placing");
  await expect.element(menu).not.toHaveFocus();
});

// Re-anchoring an open popup starts a new positioning pass, and the popup is no
// more placed during that pass than it was during the first one. A presentation
// that runs anyway acts on the position the popup is leaving. The popup already
// took its initial focus. Only a document scroll can reveal an early call to
// `scrollIntoView` during repositioning.
// https://github.com/ariakit/ariakit/issues/7019
test("keeps the popup unplaced while an open popup repositions itself", async () => {
  const menu = page.getByRole("menu", { name: "Actions" });
  const firstItem = page.getByRole("menuitem", { name: "Action 1" });
  const lastItem = page.getByRole("menuitem", { name: "Action 30" });

  window.scrollTo({ top: 700 });
  await expect.poll(() => window.scrollY).toBe(700);

  await page.getByRole("button", { name: "Actions" }).click();
  await expect.element(menu).toBeVisible();
  await page
    .getByRole("button", { name: "Finish Actions positioning" })
    .click();
  await expect.element(menu).not.toHaveAttribute("data-placing");
  // Focus is on the button that finished the pass, so the popup taking its show
  // autofocus here is the one place in the suite that separates holding that
  // half back from removing it.
  await expect.element(menu).toHaveFocus();
  await expect.element(firstItem).toBeInViewport();
  await expect.element(lastItem).not.toBeInViewport();

  await page.getByRole("button", { name: "Reposition Actions" }).click();
  await expect.element(menu).toHaveAttribute("data-placing");

  const scroll = await recordScrollEvents();
  await page
    .getByRole("button", { name: "Move to last Actions action" })
    .click();
  await expect.element(lastItem).toHaveAttribute("data-active-item");

  // Same checkpoint as the first test: a presentation that is waiting has no
  // positive state, so wait through where its scroll would have landed.
  await flushFrames();
  await expect.element(lastItem).not.toBeInViewport();
  expect(await scroll.events()).not.toContain("document");

  // The scroll the presentation held back lands once the pass is over. This
  // proves that half was deferred rather than dropped; it does not tell the two
  // worlds apart, because the unfixed one reaches the same offset earlier,
  // which is what the assertions before the release cover.
  await page
    .getByRole("button", { name: "Finish Actions positioning" })
    .click();
  await expect.element(menu).not.toHaveAttribute("data-placing");
  await expect.element(lastItem).toBeInViewport();
});

// A popup that mounts only once its store is already open has no `Popover`
// mounted to publish the show transition, so it starts out looking placed.
// Focus must still stay out until its pass finishes.
// https://github.com/ariakit/ariakit/pull/7032#discussion_r3703769238
test("keeps focus out of a popup that mounts after its store is open", async () => {
  const menu = page.getByRole("menu", { name: "Late actions" });
  const trigger = page.getByRole("button", { name: "Late actions" });

  await trigger.click();
  await expect.element(menu).toBeVisible();
  await expect.element(menu).toHaveAttribute("data-placing");
  await expect.element(trigger).toHaveFocus();

  await page
    .getByRole("button", { name: "Finish Late actions positioning" })
    .click();
  await expect.element(menu).not.toHaveAttribute("data-placing");
  await expect.element(menu).toHaveFocus();
});
