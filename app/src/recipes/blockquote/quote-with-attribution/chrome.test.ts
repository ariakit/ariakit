import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("keeps the name outside the quoted words", async () => {
  const figure = page.getByRole("figure");
  const quote = figure.getByRole("blockquote");
  await expect.element(quote).toMatchTextContent(/^A calm interface/);
  await expect.element(quote).not.toMatchTextContent("Mira Okafor");
  await expect.element(figure.getByText(/^Mira Okafor/)).toBeVisible();
  expect(figure.getByText("Designing Calm Interfaces").element().tagName).toBe(
    "CITE",
  );
});
