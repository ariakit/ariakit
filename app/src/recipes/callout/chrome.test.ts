import { expect, test } from "vitest";
import { page } from "vitest/browser";

test("renders a warning with its title in the text column", async () => {
  const note = page.getByRole("note");
  await expect.element(note.getByText("Warning")).toBeVisible();
  await expect.element(note).toMatchTextContent(/^Warning/);
  await expect
    .element(note)
    .toMatchTextContent(/Don't commit the \.env file\./);
  await expect.element(note.getByCss("[aria-hidden=true] svg")).toHaveLength(1);
});
