import { expect, onTestFinished, test } from "vitest";
import { commands, page } from "vitest/browser";

/** Reads the names in the cut, from the highest surface to the lowest one. */
function getNames() {
  const names = page.getByRole("figure").getByCss("[aria-hidden] > .w-max");
  return names
    .elements()
    .map((name) => ({
      name: name.textContent,
      top: Math.round(name.getBoundingClientRect().top),
    }))
    .toSorted((a, b) => a.top - b.top);
}

for (const scheme of ["Light", "Dark"]) {
  test(`cuts through raised and recessed surfaces on a ${scheme} page`, async () => {
    await page.getByRole("radio", { name: scheme }).click();
    await expect
      .poll(() => getNames().map(({ name }) => name))
      .toEqual(["card", "tab", "page", "track"]);
    const [card, , surface, track] = getNames();
    expect(card?.top).toBeLessThan((surface?.top ?? 0) - 10);
    expect(card?.top).toBeLessThan((track?.top ?? 0) - 10);
  });
}

test("shows a step for each wrapper with a layer", async () => {
  await page.getByRole("radio", { name: "Every wrapper" }).click();
  await expect
    .poll(() => page.getByRole("status").element().textContent)
    .toContain("how deep the HTML is");
  await expect
    .poll(() => getNames().map(({ name }) => name))
    .toEqual(["page", "h2"]);
});

test("keeps the surfaces apart when a person asks for more contrast", async () => {
  await commands.emulateMedia({ contrast: "more" });
  onTestFinished(() => commands.emulateMedia({ contrast: null }));
  await expect
    .poll(() => {
      const [card, , surface] = getNames();
      return (surface?.top ?? 0) - (card?.top ?? 0);
    })
    .toBeGreaterThan(10);
});
