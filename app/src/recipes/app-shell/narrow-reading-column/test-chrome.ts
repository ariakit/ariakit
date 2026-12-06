import { createAccessibilityNodesReader } from "#app/test-utils/accessibility.ts";
import { withFramework } from "#app/test-utils/preview.ts";

withFramework(import.meta.dirname, async ({ test, query }) => {
  // Three bar steps are 10.5px at the default shell size. The body after the
  // intro and the sidebar that starts beside it must round them the same way.
  // https://github.com/ariakit/ariakit/issues/8179
  test.describe("with room for the body sidebar", () => {
    test.use({ viewport: { width: 1500, height: 800 } });

    test("starts the body and the sidebar on one line", async ({ q }) => {
      const body = q.text(/^Most interfaces compete/);
      const label = query(q.navigation("On this page")).text("On this page");
      await test.expect(body).toBeVisible();
      await test.expect(label).toBeVisible();
      const bodyBox = await body.boundingBox();
      const labelBox = await label.boundingBox();
      test.expect(labelBox?.y).toBe(bodyBox?.y);
    });
  });

  // A band sits between two Prose columns, and the column after it continues
  // the text. Its first heading must start a new part like one in the text.
  test("spaces a heading after a band like a heading after a paragraph", async ({
    q,
  }) => {
    const afterParagraph = await q
      .heading("Why calm matters")
      .evaluate((element) => getComputedStyle(element).marginTop);
    test.expect(afterParagraph).not.toBe("0px");
    for (const name of ["Contrast without noise", "Keep reading"]) {
      await test
        .expect(q.heading(name))
        .toHaveCSS("margin-top", afterParagraph);
    }
  });

  // A pull quote repeats words from the article. Inside the article, its aside
  // is not a landmark, so it stays out of the landmark list.
  test("keeps the pull quote out of the landmarks", async ({ page, q }) => {
    const sentence = "Calm does not mean empty.";
    await test.expect(q.text(sentence, { exact: false })).toHaveCount(2);
    const readNodes = await createAccessibilityNodesReader(page);
    await test.expect
      .poll(async () => (await readNodes()).map((node) => node.name))
      .toContain("Designing calm interfaces for long reads");
    const roles = (await readNodes()).map((node) => node.role);
    test.expect(roles).toContain("article");
    test.expect(roles).not.toContain("complementary");
  });
});
