import { expect, test } from "vitest";
import { page } from "vitest/browser";
import type { Locator } from "vitest/browser";

// Inspect the original event, even when a disabled control stops propagation.
async function middleClickActivates(locator: Locator) {
  const element = locator.element();
  const auxClicks: Event[] = [];
  const record = (event: Event) => {
    // A click that lands on a different element cannot prove activation.
    if (event.target !== element) return;
    auxClicks.push(event);
  };
  const { ownerDocument } = element;
  ownerDocument.addEventListener("auxclick", record, true);
  try {
    await locator.hover();
    await locator.click({ button: "middle", force: true });
  } finally {
    ownerDocument.removeEventListener("auxclick", record, true);
  }
  expect(auxClicks, "no auxclick landed on the element").toHaveLength(1);
  return auxClicks.every((event) => !event.defaultPrevented);
}

// The navigation test in test-browser.ts covers the disabled link. Its
// `pointer-events: none` prevents `auxclick` from reaching the link.

test("middle click activates an enabled link", async () => {
  expect(
    await middleClickActivates(
      page.getByRole("link", { name: "Enabled link" }),
    ),
  ).toBe(true);
});

test("middle click activates an enabled tab rendered as a link", async () => {
  expect(
    await middleClickActivates(page.getByRole("tab", { name: "Overview" })),
  ).toBe(true);
});

// https://github.com/ariakit/ariakit/issues/7153
test("middle click does not activate an accessible disabled link", async () => {
  const link = page.getByRole("link", { name: "Accessible disabled link" });
  expect(await middleClickActivates(link)).toBe(false);
});

// https://github.com/ariakit/ariakit/issues/7153
test("middle click does not activate a disabled tab rendered as a link", async () => {
  expect(
    await middleClickActivates(page.getByRole("tab", { name: "Billing" })),
  ).toBe(false);
});
