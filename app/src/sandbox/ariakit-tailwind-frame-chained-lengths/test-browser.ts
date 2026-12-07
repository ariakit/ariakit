import type { query as getQuery } from "@ariakit/test/playwright";
import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

type Query = ReturnType<typeof getQuery>;

interface ExpectFrameLengthsParams {
  panel: Query;
  // Half an em or half a line of the 20px/30px frame text. Half of the
  // 16px/24px panel text would be 8px or 12px.
  length: string;
}

async function expectFrameLengths({ panel, length }: ExpectFrameLengthsParams) {
  const frame = (name: string) => panel.group(name);
  await expect(frame("Padding")).toHaveCSS("padding-top", length);
  await expect(frame("Frame padding")).toHaveCSS("padding-top", length);
  await expect(frame("Margin")).toHaveCSS("margin-top", length);
  await expect(frame("Negative margin")).toHaveCSS("margin-top", `-${length}`);
  await expect(frame("Forced radius")).toHaveCSS(
    "border-top-left-radius",
    length,
  );
  await expect(frame("Forced frame radius")).toHaveCSS(
    "border-top-left-radius",
    length,
  );
  await expect(frame("Border")).toHaveCSS("border-top-width", length);
  await expect(frame("Ring")).toHaveCSS(
    "box-shadow",
    new RegExp(` 0px 0px 0px ${length}\\b`),
  );
  // On a darker layer, the adaptive edge is a border.
  await expect(frame("Bordering")).toHaveCSS("border-top-width", length);
  await expect(frame("Divide")).toHaveCSS("border-top-width", length);
  await expect(frame("Divide")).toHaveCSS("border-bottom-width", length);
}

withFramework(import.meta.dirname, async ({ test, query }) => {
  // https://github.com/ariakit/ariakit/issues/8637
  test("resolves an em that reaches each frame length through custom properties against the frame text", async ({
    q,
  }) => {
    const panel = query(q.region("Em in a frame panel"));
    await expectFrameLengths({ panel, length: "10px" });
  });

  // https://github.com/ariakit/ariakit/issues/8637
  test("resolves an lh that reaches each frame length through custom properties against the frame line height", async ({
    q,
  }) => {
    const panel = query(q.region("Line in a frame panel"));
    await expectFrameLengths({ panel, length: "15px" });
  });

  // https://github.com/ariakit/ariakit/issues/8637
  // https://github.com/ariakit/ariakit/issues/8699
  test("resolves an em that reaches an arbitrary math frame length through custom properties against the frame text", async ({
    q,
  }) => {
    const panel = query(q.region("Em math in a frame panel"));
    await expect(panel.group("Margin")).toHaveCSS("margin-top", "10px");
    await expect(panel.group("Negative margin")).toHaveCSS(
      "margin-top",
      "-10px",
    );
    await expect(panel.group("Border")).toHaveCSS("border-top-width", "10px");
    await expect(panel.group("Ring")).toHaveCSS(
      "box-shadow",
      / 0px 0px 0px 10px\b/,
    );
    await expect(panel.group("Bordering")).toHaveCSS(
      "border-top-width",
      "10px",
    );
    await expect(panel.group("Divide")).toHaveCSS("border-top-width", "10px");
    await expect(panel.group("Divide")).toHaveCSS(
      "border-bottom-width",
      "10px",
    );
  });

  // https://github.com/ariakit/ariakit/issues/8637
  test("resolves an em that reaches the padding and radius of a frame without a frame parent against the frame text", async ({
    q,
  }) => {
    const panel = query(q.region("Em without a frame parent"));
    await expect(panel.group("Padding")).toHaveCSS("padding-top", "10px");
    await expect(panel.group("Radius")).toHaveCSS(
      "border-top-left-radius",
      "10px",
    );
    await expect(panel.group("Frame radius")).toHaveCSS(
      "border-top-left-radius",
      "10px",
    );
  });
});
