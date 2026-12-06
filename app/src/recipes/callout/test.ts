import { q } from "@ariakit/test";
import { expect, test } from "vitest";

test("renders a warning with its title in the text column", () => {
  const note = q.note();
  expect(note).toHaveTextContent(/^Warning/);
  expect(note).toHaveTextContent(/Don't commit the \.env file\./);
  const icon = note.querySelector("svg");
  expect(icon).not.toBeNull();
  expect(icon?.closest("[aria-hidden='true']")).not.toBeNull();
});
