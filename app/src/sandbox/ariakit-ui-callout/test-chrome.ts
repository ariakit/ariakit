import type { Locator } from "@playwright/test";
import { isPreviewHydrated } from "#app/lib/preview-hydration.ts";
import { withFramework } from "#app/test-utils/preview.ts";

// The text of a callout includes its visually hidden text, which screen readers
// read, so the type word must be in it exactly once.
async function countWord(note: Locator, word: string) {
  const text = (await note.textContent()) ?? "";
  return text.split(word).length - 1;
}

withFramework(import.meta.dirname, async ({ query, test }) => {
  test("renders each type as a note with its type word as the title", async ({
    q,
  }) => {
    const notes = query(q.article("Types")).note();
    const words = ["Note", "Tip", "Important", "Warning", "Caution"];
    await test.expect(notes).toHaveCount(words.length);
    for (const [index, word] of words.entries()) {
      const note = notes.nth(index);
      await test.expect(query(note).text(word)).toBeVisible();
      test.expect(await countWord(note, word)).toBe(1);
    }
  });

  test("says the type word once before a custom title", async ({ q }) => {
    const note = query(q.article("Custom title")).note();
    await test.expect(note).toHaveText(/^Warning: Preview links are public/);
    test.expect(await countWord(note, "Warning")).toBe(1);
  });

  test("renders a custom title as a heading", async ({ q }) => {
    const box = query(q.article("Heading title"));
    await test.expect(box.heading("Delete the workspace")).toBeVisible();
    await test.expect(box.note()).toHaveText(/^Caution: Delete the workspace/);
    test.expect(await countWord(box.note(), "Caution")).toBe(1);
  });

  test("renders the default title as a heading", async ({ q }) => {
    const box = query(q.article("Default heading title"));
    await test.expect(box.heading("Tip")).toBeVisible();
    test.expect(await countWord(box.note(), "Tip")).toBe(1);
  });

  test("keeps the type word of a hidden title", async ({ q }) => {
    const box = query(q.article("Hidden title"));
    await test.expect(box.note()).toHaveText(/^Note/);
    // The title stays in the accessibility tree in a box of one pixel, which
    // Playwright counts as visible.
    const title = await box.text("Note").boundingBox();
    test.expect(title?.width).toBeLessThanOrEqual(1);
    test.expect(title?.height).toBeLessThanOrEqual(1);
    test.expect(await countWord(box.note(), "Note")).toBe(1);
  });

  test("keeps the default title next to a wrapped title", async ({ q }) => {
    const box = query(q.article("Wrapped title"));
    await test
      .expect(box.heading("Billing moves to the new plan"))
      .toBeVisible();
    await test.expect(box.text("Important")).toBeVisible();
    test.expect(await countWord(box.note(), "Important")).toBe(1);
  });

  test("hides the icons from assistive technology", async ({ q }) => {
    const icons = q.note().locator("svg");
    await test.expect(icons.first()).toBeVisible();
    for (const icon of await icons.all()) {
      await test
        .expect(icon.locator("xpath=ancestor::*[@aria-hidden='true']"))
        .toHaveCount(1);
    }
  });

  test("takes the role that a caller passes", async ({ q }) => {
    const box = query(q.article("Role"));
    await test
      .expect(box.complementary("Release notes"))
      .toHaveText(/^NoteVersion 2 adds dark mode\.$/);
    await test.expect(box.note()).toHaveCount(0);
  });

  test("hydrates without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text());
      }
    });
    await page.reload();
    await page.waitForFunction(isPreviewHydrated);
    test.expect(errors).toEqual([]);
  });
});
