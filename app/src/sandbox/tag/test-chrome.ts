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
  for (const [tag, expected] of [
    ["React", initial],
    ["Vue", [...initial, "Vue"]],
  ] as const) {
    // https://github.com/ariakit/ariakit/issues/8904
    test(`undoes inserting ${tag} and its delimiter in one input event`, async ({
      page,
      q,
    }) => {
      const input = q.textbox("Tags");
      await input.click();
      await page.keyboard.insertText(`${tag} `);
      await test.expect(input).toHaveValue("");
      await test.expect(q.option()).toHaveText(expected);
      await page.keyboard.press("ControlOrMeta+z");
      await test.expect(input).toHaveValue(`${tag} `);
      await test.expect(q.option()).toHaveText(initial);
      await page.keyboard.press("ControlOrMeta+Shift+z");
      await test.expect(input).toHaveValue("");
      await test.expect(q.option()).toHaveText(expected);
    });
  }
});
