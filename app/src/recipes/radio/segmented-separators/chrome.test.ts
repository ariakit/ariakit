import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("hides the separator before a segment while it is checked", async () => {
  // Week is checked at first, so the separators on its sides already hide.
  const year = page.getByRole("radio", { name: "Year" });
  // The input fills its card, which follows the separator.
  const mark = year.element().parentElement?.previousElementSibling;
  if (!(mark instanceof HTMLElement))
    throw new Error("Missing separator before Year");
  await expect.element(mark).toHaveAttribute("aria-hidden", "true");
  await expect.element(mark).toHaveStyle("opacity: 1");
  await page.getByRole("radio", { name: "Month" }).click();
  await expect.element(mark).toHaveStyle("opacity: 0");
  // The click leaves the pointer on Month, which would also hide the mark, so
  // hover another segment. Week is no longer checked, so the mark before it
  // shows, and hiding it again on hover crosses its whole transition.
  const day = page.getByRole("radio", { name: "Day" });
  const dayMark = day.element().parentElement?.nextElementSibling;
  if (!(dayMark instanceof HTMLElement))
    throw new Error("Missing separator after Day");
  await expect.element(dayMark).toHaveStyle("opacity: 1");
  await day.hover();
  await expect.element(dayMark).toHaveStyle("opacity: 0");
  await expect.element(mark).toHaveStyle("opacity: 0");
});

test("skips the disabled segment with the arrow keys", async () => {
  await expect
    .element(page.getByRole("radio", { name: "Year" }))
    .toBeDisabled();
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("radio", { name: "Month" }))
    .toBeChecked();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("radio", { name: "Year" }))
    .not.toBeChecked();
  await expect.element(page.getByRole("radio", { name: "Day" })).toBeChecked();
});

test("puts a hidden separator before each segment after the first", () => {
  const card = (name: string) =>
    page.getByRole("radio", { name }).element().closest("label");
  expect(card("Day")?.previousElementSibling).toBeNull();
  for (const name of ["Week", "Month", "Year"]) {
    expect(card(name)?.previousElementSibling).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  }
});

test("shows the distance of the checked range", async () => {
  const status = page.getByRole("status");
  await expect.element(status).toMatchTextContent("24.6 km");
  await page.getByRole("radio", { name: "Month" }).click();
  await expect.element(status).toMatchTextContent("88.1 km");
});
