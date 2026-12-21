import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

test("marks every section in order when the body scrolls", async () => {
  const nav = page.getByRole("navigation", { name: "On this page" });
  // Scroll the body in small steps, as a wheel does, and read the current link
  // after the frame that updates it.
  const element = nav.element();
  const { body } = document;
  const seen: string[] = [];
  const max = body.scrollHeight - body.clientHeight;
  for (let top = 0; top <= max + 8; top += 8) {
    body.scrollTop = top;
    await flushFrames();
    const name = element.querySelector("[aria-current]")?.textContent;
    if (name && seen.at(-1) !== name) {
      seen.push(name);
    }
  }
  // The short final sections become current as the activation line slides down
  // at the end of the body.
  expect(seen).toEqual(["Overview", "Usage", "Styling", "Notes", "Credits"]);
  await expect
    .element(nav.getByRole("link", { name: "Credits" }))
    .toHaveAttribute("aria-current", "location");
});
