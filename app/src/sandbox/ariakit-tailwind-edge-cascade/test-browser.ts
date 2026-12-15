import { expect } from "@playwright/test";
import { withFramework } from "#app/test-utils/preview.ts";

// Layers without an edge channel utility use a shorter default edge. Each
// engine resolves the cascade layers and var() fallbacks that turn it off, so
// this runs in every desktop project.
withFramework(import.meta.dirname, async ({ test }) => {
  test("edge utilities apply wherever the base styles are in the cascade", async ({
    q,
  }) => {
    const borderColor = (label: string) =>
      q
        .text(label, { exact: true })
        .evaluate((element) => getComputedStyle(element).borderTopColor);
    const red = await borderColor("Class utilities");
    expect(red).not.toBe(await borderColor("No edge utility"));
    // Soft assertions report every case that fails, not only the first one.
    for (const label of [
      "Base styles outside a layer",
      "Base styles outside a layer with a bare color",
      "Important base styles",
      "Edge in an earlier layer",
    ]) {
      await expect
        .soft(q.text(label, { exact: true }))
        .toHaveCSS("border-top-color", red);
    }
  });

  test("layers inside an edge utility keep the default edge color", async ({
    q,
  }) => {
    const color = await q
      .text("Layer in a plain parent", { exact: true })
      .evaluate((element) => getComputedStyle(element).borderTopColor);
    await expect(
      q.text("Layer in a red edge parent", { exact: true }),
    ).toHaveCSS("border-top-color", color);
  });
});
