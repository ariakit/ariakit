import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test }) => {
  // https://github.com/ariakit/ariakit/issues/8904
  test("undoes a typed duplicate without removing the previous tag", async ({
    page,
    q,
  }) => {
    await page.keyboard.press("Tab");
    await page.keyboard.type("abc React ");
    const expected = ["JavaScript", "React", "abc"];
    const input = q.textbox("Tags");
    await test.expect(q.option()).toHaveText(expected);
    await test.expect(input).toHaveValue("");
    await page.keyboard.press("ControlOrMeta+z");
    await test.expect(input).toHaveValue("React");
    await test.expect(q.option()).toHaveText(expected);
    await page.keyboard.press("ControlOrMeta+Shift+z");
    await test.expect(input).toHaveValue("");
    await test.expect(q.option()).toHaveText(expected);
  });

  const initial = ["JavaScript", "React"];
  for (const [event, draft, tag, tail] of [
    ["insertText", "", "React", ""],
    ["insertText", "", "Vue", ""],
    ["insertText", "", "Vue", "neo"],
    ["plain", "", "Vue", ""],
    ["plain", "Vue", "Vue", ""],
    ["plain", "", "Vue", "neo"],
  ] as const) {
    const value = `${tag} ${tail}`;
    // https://github.com/ariakit/ariakit/issues/8904
    test(`undoes ${event} input changing "${draft}" to "${value}"`, async ({
      page,
      q,
    }) => {
      const input = q.textbox("Tags");
      const expected = tag === "React" ? initial : [...initial, tag];
      await input.click();
      if (draft) {
        await page.keyboard.type(draft);
      }
      if (event === "plain") {
        await input.evaluate((element: HTMLInputElement, text) => {
          element.setRangeText(text, 0, element.value.length, "end");
          element.dispatchEvent(new Event("input", { bubbles: true }));
        }, value);
      } else {
        await page.keyboard.insertText(value);
      }
      await test.expect(q.option()).toHaveText(expected);
      await test.expect(input).toHaveValue(tail);
      await page.keyboard.press("ControlOrMeta+z");
      await test.expect(q.option()).toHaveText(initial);
      await test.expect(input).toHaveValue(draft || value);
      await page.keyboard.press("ControlOrMeta+z");
      await test.expect(input).toHaveValue("");
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await test.expect(input).toHaveValue(draft || value);
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await test.expect(q.option()).toHaveText(expected);
      await test.expect(input).toHaveValue(tail);
    });
  }
});
