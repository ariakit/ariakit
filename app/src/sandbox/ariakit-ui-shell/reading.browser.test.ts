import { expect, test, beforeEach } from "vitest";
import { page } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";
import { selectScenario } from "./browser.test-helper.ts";

beforeEach(() => page.viewport(1440, 900));

beforeEach(async () => {
  await selectScenario("reading");
});

test("sets the md text and column without a main size", async () => {
  await page
    .getByRole("combobox", { name: "Main size" })
    .selectOptions("default");
  await expect
    .element(page.getByText("Body prose"))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByRole("button", { name: "Unsized button" }))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByText("Page header"))
    .toHaveStyle("font-size: 14px");
  expect(getBox(page.getByText("Body prose")).width).toBeCloseTo(672, 0);
});

test("keeps the shell's text and a 42rem column at auto", async () => {
  await expect
    .element(page.getByRole("combobox", { name: "Main size" }))
    .toHaveValue("auto");
  await expect
    .element(page.getByText("Body prose"))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 14px");
  await expect
    .element(page.getByRole("button", { name: "Unsized button" }))
    .toHaveStyle("font-size: 14px");
  await expect
    .element(page.getByText("Page header"))
    .toHaveStyle("font-size: 14px");
  expect(getBox(page.getByText("Body prose")).width).toBeCloseTo(672, 0);
});

for (const { size, text, column } of [
  { size: "sm", text: 14, column: 588 },
  { size: "md", text: 16, column: 672 },
  { size: "lg", text: 18, column: 756 },
]) {
  test(`sets main's text and a 42em column at ${size}, and bars keep the shell's text`, async () => {
    await page.getByRole("combobox", { name: "Main size" }).selectOptions(size);
    const textSize = `${text}px`;
    await expect
      .poll(() =>
        getComputedStyle(
          page.getByText("Body prose").element(),
        ).getPropertyValue("font-size"),
      )
      .toBe(textSize);
    await expect
      .poll(() =>
        getComputedStyle(
          page.getByText("Intro prose").element(),
        ).getPropertyValue("font-size"),
      )
      .toBe(textSize);
    await expect
      .poll(() =>
        getComputedStyle(
          page.getByText("Plain text").element(),
        ).getPropertyValue("font-size"),
      )
      .toBe(textSize);
    await expect
      .poll(() =>
        getComputedStyle(
          page.getByRole("button", { name: "Unsized button" }).element(),
        ).getPropertyValue("font-size"),
      )
      .toBe(textSize);
    await expect
      .element(page.getByText("Page header"))
      .toHaveStyle("font-size: 14px");
    await expect
      .element(page.getByText("Page header"))
      .toHaveStyle("line-height: 20px");
    await expect
      .element(page.getByText("Site header"))
      .toHaveStyle("font-size: 14px");
    const body = getBox(page.getByText("Body prose"));
    expect(body.width).toBeCloseTo(column, 0);
    for (const name of ["Page header", "Intro prose"]) {
      const part = getBox(page.getByText(name));
      expect(part.x).toBeCloseTo(body.x, 0);
      expect(part.width).toBeCloseTo(body.width, 0);
    }
  });
}

test("keeps every column aligned when a part changes its own text", async () => {
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("lg");
  await page.getByRole("checkbox", { name: "Smaller intro" }).click();
  await expect
    .element(page.getByText("Intro prose"))
    .toHaveStyle("font-size: 12px");
  const intro = getBox(page.getByText("Intro prose"));
  const body = getBox(page.getByText("Body prose"));
  expect(intro.x).toBeCloseTo(body.x, 0);
  expect(intro.width).toBeCloseTo(756, 0);
  expect(body.width).toBeCloseTo(756, 0);
});

test("follows the text around Prose unless Prose sets its own size", async () => {
  await expect
    .element(page.getByText("Prose in smaller text"))
    .toHaveStyle("font-size: 16px");
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("lg");
  await expect
    .element(page.getByText("Prose in smaller text"))
    .toHaveStyle("font-size: 12px");
  await expect
    .element(page.getByText("Prose with its own size"))
    .toHaveStyle("font-size: 14px");
  await expect
    .element(page.getByText("Prose with its own size"))
    .toHaveStyle("line-height: 22.75px");
});

test("lets a maximum width replace the column of the size", async () => {
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("lg");
  await page.getByRole("checkbox", { name: "Wider column" }).click();
  await expect
    .poll(() => getBox(page.getByText("Body prose")).width)
    .toBeCloseTo(800, 0);
});

test("stops the main size at a shell inside it", async () => {
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("lg");
  await expect
    .element(page.getByText("Automatic panel header"))
    .toHaveStyle("font-size: 14px");
  await expect
    .element(page.getByText("Automatic panel header"))
    .toHaveStyle("line-height: 20px");
  await expect
    .element(page.getByText("Automatic panel prose"))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByText("Large panel header"))
    .toHaveStyle("font-size: 18px");
  await expect
    .element(page.getByText("Large panel prose"))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByText("Sized panel header"))
    .toHaveStyle("font-size: 14px");
  await expect
    .element(page.getByText("Sized panel prose"))
    .toHaveStyle("font-size: 18px");
});

test("steps large main text down in a small shell unless the minimum size keeps it", async () => {
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("lg");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 18px");
  // At exactly 40rem, this shell keeps the large text. The narrower nested
  // shell doesn't, so the query reads the nearest shell, not the viewport. The
  // page fits this height, as a scrollbar would narrow the shell below 40rem.
  await page.viewport(640, 1200);
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 18px");
  await expect
    .element(page.getByText("Sized panel prose"))
    .toHaveStyle("font-size: 16px");
  await page.viewport(480, 900);
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("line-height: 24px");
  await expect
    .element(page.getByRole("button", { name: "Unsized button" }))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByText("Body prose"))
    .toHaveStyle("font-size: 16px");
  await expect
    .element(page.getByText("Page header"))
    .toHaveStyle("font-size: 14px");
  await expect
    .element(page.getByText("Page header"))
    .toHaveStyle("line-height: 20px");
  await expect
    .element(page.getByText("Site header"))
    .toHaveStyle("font-size: 14px");
  await page
    .getByRole("combobox", { name: "Main minimum size" })
    .selectOptions("lg");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 18px");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("line-height: 28px");
  await expect
    .element(page.getByText("Body prose"))
    .toHaveStyle("font-size: 18px");
});

test("keeps other main sizes in a small shell", async () => {
  await page.viewport(480, 900);
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 14px");
  await expect
    .element(page.getByText("Body prose"))
    .toHaveStyle("font-size: 16px");
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("md");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 16px");
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("sm");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 14px");
  await page
    .getByRole("combobox", { name: "Main minimum size" })
    .selectOptions("lg");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 14px");
  await page.getByRole("combobox", { name: "Main size" }).selectOptions("md");
  await expect
    .element(page.getByText("Plain text"))
    .toHaveStyle("font-size: 16px");
});

test("keeps the default gutter on the edge of the bars", async () => {
  await page.viewport(480, 900);
  for (const size of ["auto", "lg"]) {
    await page.getByRole("combobox", { name: "Main size" }).selectOptions(size);
    const bar = getBox(page.getByText("Site header"));
    await expect
      .poll(() => getBox(page.getByText("Body prose")).x)
      .toBeCloseTo(bar.x, 0);
    expect(getBox(page.getByText("Page header")).x).toBeCloseTo(bar.x, 0);
  }
});
