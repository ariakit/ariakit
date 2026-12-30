import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

// https://github.com/ariakit/ariakit/pull/6832
test("does not scroll with smooth scrolling", async () => {
  page.getByRole("combobox", { name: "Favorite fruit" }).element().focus();
  window.scrollTo({ top: 100, behavior: "instant" });
  await expect.poll(() => window.scrollY).toBe(100);
  document.documentElement.style.scrollBehavior = "smooth";
  const scrollY = window.scrollY;
  let moved = false;
  const record = () => {
    if (window.scrollY !== scrollY) {
      moved = true;
    }
  };
  window.addEventListener("scroll", record);
  onTestFinished(() => window.removeEventListener("scroll", record));

  await userEvent.keyboard("{Enter}");

  await expect
    .element(page.getByRole("listbox", { name: "Favorite fruit" }))
    .toBeVisible();
  // A prevented scroll has no positive completion state, so wait through the
  // pending presentation callback and Safari's smooth-scroll checkpoint.
  await flushFrames(2);
  expect(moved).toBe(false);
  expect(window.scrollY).toBe(100);
});
