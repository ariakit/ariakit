import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

async function copy(page: Page, text: string) {
  await page.evaluate((text) => navigator.clipboard.writeText(text), text);
}

async function paste(page: Page) {
  const isMac = await page.evaluate(() => navigator.platform.startsWith("Mac"));
  const modifier = isMac ? "Meta" : "Control";
  await page.keyboard.press(`${modifier}+V`);
}

async function tags(page: Page) {
  const options = await page.getByRole("option").all();
  return Promise.all(options.map((el) => el.textContent()));
}

withFramework(import.meta.dirname, async ({ test }) => {
  test.beforeEach(async ({ context, browserName }) => {
    // Firefox rejects these permission names and WebKit doesn't need them,
    // which is why this is the only project that grants them. Chromium keeps
    // the explicit grant this file already had, rather than relying on its
    // automatic clipboard-write grant for a focused document.
    if (browserName !== "chromium") return;
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  });

  test("focuses the input when clicking on the control", async ({ q }) => {
    // The tag list has a display: contents style and generates no box, so the
    // control is the element that receives clicks on the field's padding.
    await q.group("Tags").click({ position: { x: 4, y: 4 } });
    await expect(q.textbox("Tags")).toBeFocused();
  });

  test("paste tag without delimiters from tag list", async ({ page, q }) => {
    await copy(page, "abc");
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowLeft");
    await paste(page);
    await expect(q.textbox("Tags")).toBeFocused();
    await expect(q.textbox("Tags")).toHaveValue("abc");
    await expect(q.option("abc")).not.toBeVisible();
  });

  // https://github.com/ariakit/ariakit/issues/8904
  test("pastes space-separated tags as one undoable edit", async ({
    page,
    q,
  }) => {
    await copy(page, "abc def ghi");
    await page.keyboard.press("Tab");
    await paste(page);
    await expect(q.textbox("Tags")).toHaveValue("");
    await expect(q.textbox("Tags")).toBeFocused();
    const pasted = ["JavaScript", "React", "abc", "def", "ghi"];
    await expect.poll(() => tags(page)).toEqual(pasted);
    await page.keyboard.press("ControlOrMeta+z");
    await expect.poll(() => tags(page)).toEqual(["JavaScript", "React"]);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await expect.poll(() => tags(page)).toEqual(pasted);
  });

  test("paste tags with comma and space", async ({ page, q }) => {
    await copy(page, "abc def, ghi");
    await page.keyboard.press("Tab");
    await paste(page);
    await expect(q.textbox("Tags")).toHaveValue("");
    await expect(q.textbox("Tags")).toBeFocused();
    expect(await tags(page)).toEqual(["JavaScript", "React", "abc def", "ghi"]);
  });

  test("paste tags with semicolon, comma and space", async ({ page, q }) => {
    await copy(page, "abc def, ghi; jkl");
    await page.keyboard.press("Tab");
    await paste(page);
    await expect(q.textbox("Tags")).toHaveValue("");
    await expect(q.textbox("Tags")).toBeFocused();
    expect(await tags(page)).toEqual([
      "JavaScript",
      "React",
      "abc def, ghi",
      "jkl",
    ]);
  });

  test("paste tags with semicolon, comma and space from tag list", async ({
    page,
    q,
  }) => {
    await copy(page, "abc def, ghi; jkl");
    await page.keyboard.press("Tab");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await expect(q.option("JavaScript")).toBeFocused();
    await paste(page);
    await expect(q.textbox("Tags")).toHaveValue("");
    await expect(q.textbox("Tags")).toBeFocused();
    expect(await tags(page)).toEqual([
      "JavaScript",
      "React",
      "abc def, ghi",
      "jkl",
    ]);
  });

  test("paste tags with a final newline", async ({ page, q }) => {
    await copy(page, "abc, def\n");
    await page.keyboard.press("Tab");
    await paste(page);
    await expect(q.textbox("Tags")).toHaveValue("");
    await expect(q.textbox("Tags")).toBeFocused();
    expect(await tags(page)).toEqual(["JavaScript", "React", "abc", "def"]);
  });
});
