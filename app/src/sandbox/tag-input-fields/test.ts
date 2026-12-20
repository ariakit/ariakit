import { click, dispatch, press, q, type } from "@ariakit/test";
import { expect, test } from "vitest";

// Reproduces https://github.com/ariakit/ariakit/issues/6333
test("splits string delimiters with regex metacharacters literally", async () => {
  await type("one.two.", q.textbox("Dot tags"));
  expect(q.text("Dot tags values: one, two")).toBeVisible();
});

// Reproduces https://github.com/ariakit/ariakit/issues/6333
test("does not throw on string delimiters that are invalid regex patterns", async () => {
  await type("one+two+", q.textbox("Plus tags"));
  expect(q.text("Plus tags values: one, two")).toBeVisible();
});

// Reproduces https://github.com/ariakit/ariakit/issues/6333
test("does not freeze on string delimiters that match empty regexes", async () => {
  await type("one|two|", q.textbox("Pipe tags"));
  expect(q.text("Pipe tags values: one, two")).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/8904
test("restores the draft when setValues clears the input", async () => {
  const input = q.textbox("Controlled tags");
  await type("abc ", input);
  expect(q.text("Controlled tags: abc")).toBeVisible();
  expect(input).toHaveValue("");
  await press("z", null, { ctrlKey: true });
  expect(q.text("Controlled tags: none")).toBeVisible();
  expect(input).toHaveValue("abc");
  await press("z", null, { ctrlKey: true });
  expect(input).toHaveValue("");
  await press("y", null, { ctrlKey: true });
  expect(input).toHaveValue("abc ");
  await press("y", null, { ctrlKey: true });
  expect(q.text("Controlled tags: abc")).toBeVisible();
  expect(input).toHaveValue("");
});

// https://github.com/ariakit/ariakit/issues/8904
test("keeps trailing text when setValues clears an unchanged draft", async () => {
  const input = q.textbox("Controlled tags");
  await type("def", input);
  await click(q.checkbox("Update draft while typing"));
  await click(input);
  await dispatch.input(input, {
    target: { value: "abc def" },
    inputType: "insertText",
  });
  expect(q.text("Controlled tags: abc")).toBeVisible();
  expect(input).toHaveValue("def");
  await press("z", null, { ctrlKey: true });
  expect(q.text("Controlled tags: none")).toBeVisible();
  expect(input).toHaveValue("def");
});
