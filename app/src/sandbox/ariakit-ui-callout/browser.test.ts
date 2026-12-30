import { expect, test } from "vitest";
import { page, commands } from "vitest/browser";
import { expectMedia } from "#app/test-utils/browser/ariakit-ui.ts";
import { getTextContrast } from "#app/test-utils/browser/contrast.ts";

test("scrolls a long line of code inside a narrow callout", () => {
  const box = page.getByRole("article", { name: "Long code line" });
  const note = box.getByRole("note");
  const code = box.getByRole("region", { name: "Install command" });
  const column = note.element().parentElement?.getBoundingClientRect();
  const noteBox = note.element().getBoundingClientRect();
  expect(noteBox.width).toBe(column?.width);
  const overflow = code.element().scrollWidth - code.element().clientWidth;
  expect(overflow).toBeGreaterThan(0);
});

// WCAG 1.4.3 asks for 4.5:1 for normal text. The tint colors the title, and the
// plain body text keeps the color of the text around the callout.
test("keeps the title and the body readable on each type", async () => {
  const notes = page
    .getByRole("article", { name: "Types" })
    .getByRole("note")
    .all();
  expect(notes).toHaveLength(5);
  for (const colorScheme of ["light", "dark"] as const) {
    for (const contrast of ["no-preference", "more"] as const) {
      // The colors come from media queries, so they follow the emulated media
      // without a reload.
      await commands.emulateMedia({ colorScheme, contrast });
      await expectMedia(`(prefers-color-scheme: ${colorScheme})`);
      await expectMedia(`(prefers-contrast: ${contrast})`);
      for (const note of notes) {
        const [title, body] = note.getByCss("p").all();
        if (!title) throw new Error("Missing title");
        if (!body) throw new Error("Missing body");
        const label = `${title.element().textContent} ${colorScheme} ${contrast}`;
        const titleContrast = getTextContrast(title, note);
        const bodyContrast = getTextContrast(body, note);
        expect(titleContrast, label).toBeGreaterThanOrEqual(4.5);
        expect(bodyContrast, label).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});
