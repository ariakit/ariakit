import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("opens the section with a quote and its source", async () => {
  await expect
    .element(page.getByRole("heading", { name: "Reliability" }))
    .toBeVisible();
  const figure = page.getByRole("figure");
  await expect
    .element(figure.getByRole("blockquote"))
    .toMatchTextContent("Simplicity is prerequisite for reliability.");
  await expect
    .element(figure.getByRole("blockquote"))
    .not.toMatchTextContent("Dijkstra");
  await expect.element(figure.getByText(/^Edsger W. Dijkstra/)).toBeVisible();
});
