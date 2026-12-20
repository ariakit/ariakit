import { click, press, q } from "@ariakit/test";
import { expect, test } from "vitest";

// https://github.com/ariakit/ariakit/issues/3729
test.each(["Disclosure first", "Anchor first"])(
  "keeps the explicit anchor when the %s disclosure is clicked",
  async (label) => {
    const anchor = q.status(`${label} current anchor`);
    expect(anchor).toHaveTextContent("explicit");

    await click(q.button(`Open ${label}`));

    expect(anchor).toHaveTextContent("explicit");
    expect(q.dialog(`${label} details`)).toBeVisible();
  },
);

// https://github.com/ariakit/ariakit/issues/3729
test("falls back to the disclosure when the explicit anchor unmounts", async () => {
  const label = "Disclosure first";
  const anchor = q.status(`${label} current anchor`);

  await click(q.button(`Open ${label}`));
  await click(q.button(`Remove ${label} anchor`));

  expect(anchor).toHaveTextContent("button");
  expect(q.dialog(`${label} details`)).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3729
test("clears the disclosure fallback when it unmounts", async () => {
  const label = "Disclosure first";

  await click(q.button(`Open ${label}`));
  await click(q.button(`Remove ${label} anchor`));
  await click(q.button(`Remove ${label} disclosure`));

  expect(q.status(`${label} current anchor`)).toHaveTextContent("none");
  expect(q.status(`${label} current disclosure`)).toHaveTextContent("none");
  expect(q.dialog(`${label} details`)).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3729
test("restores the disclosure when a callback ref changes", async () => {
  await click(q.button("Mount changing disclosure ref"));
  await click(q.button("Change disclosure ref"));

  expect(q.status("Changing ref current disclosure")).toHaveTextContent(
    "button",
  );

  await click(q.button("Open changing ref"));
  expect(q.dialog("Changing ref details")).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3729
test("keeps MenuButton as the disclosure for MenuAnchor", async () => {
  const button = q.button("Open Menu");

  await click(button);

  expect(q.menu("Menu items")).toBeVisible();
  expect(q.status("Menu current anchor")).toHaveTextContent("explicit");
  expect(q.status("Menu current disclosure")).toHaveTextContent("button");

  await press("Escape");
  expect(button).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/3729
test("preserves SelectAnchor when Select opens", async () => {
  await click(q.combobox("Open Select"));

  expect(q.listbox("Select items")).toBeVisible();
  expect(q.status("Select current anchor")).toHaveTextContent("explicit");
});

// https://github.com/ariakit/ariakit/issues/3729
test.each([
  ["Explicit", "explicit"],
  ["Input", "input"],
  ["Disclosure", "button"],
] as const)("uses the %s Combobox anchor", async (label, expectedAnchor) => {
  await click(q.button(`Open ${label} Combobox`));

  expect(q.listbox(`${label} Combobox items`)).toBeVisible();
  expect(q.status(`${label} Combobox current anchor`)).toHaveTextContent(
    expectedAnchor,
  );
  expect(q.status(`${label} Combobox current disclosure`)).toHaveTextContent(
    label === "Disclosure" ? "button" : "input",
  );

  await press("Escape");
  expect(q.listbox.maybe(`${label} Combobox items`)).not.toBeInTheDocument();
});

// https://github.com/ariakit/ariakit/issues/3729
test("uses ComboboxDisclosure when the combobox input unmounts", async () => {
  await click(q.button("Open Input Combobox"));
  await click(q.button("Remove Input Combobox input"));

  expect(q.status("Input Combobox current anchor")).toHaveTextContent("button");
  expect(q.status("Input Combobox current disclosure")).toHaveTextContent(
    "button",
  );
  expect(q.listbox("Input Combobox items")).toBeVisible();
});

// https://github.com/ariakit/ariakit/issues/3729
test.each([
  ["Non-composite input", "input"],
  ["Non-composite explicit", "explicit"],
] as const)("uses the %s Combobox anchor", async (label, expectedAnchor) => {
  await click(q.button("Mount non-composite Comboboxes"));

  expect(q.listbox(`${label} Combobox items`)).toBeVisible();
  expect(q.status(`${label} Combobox current anchor`)).toHaveTextContent(
    expectedAnchor,
  );
});

// https://github.com/ariakit/ariakit/issues/3729
test("provides the Combobox store to disclosure descendants", () => {
  expect(q.status("Scoped Combobox context")).toHaveTextContent("right");
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps the popover pinned to the previous disclosure", async () => {
  const anchor = q.status("Pinned popover current anchor");

  await click(q.button("Pin popover to first trigger"));
  expect(q.dialog("Pinned popover details")).toBeVisible();
  expect(anchor).toHaveTextContent("first");

  await click(q.button("Switch popover to second trigger"));
  expect(anchor).toHaveTextContent("first");

  await click(q.button("Unpin popover"));
  expect(anchor).toHaveTextContent("second");
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps the combobox popover pinned to the previous input", async () => {
  const anchor = q.status("Pinned combobox current anchor");

  await click(q.button("Pin combobox to first input"));
  expect(q.listbox("Pinned combobox items")).toBeVisible();
  expect(anchor).toHaveTextContent("first");

  await click(q.button("Switch combobox to second input"));
  expect(anchor).toHaveTextContent("first");

  await click(q.button("Unpin combobox"));
  expect(anchor).toHaveTextContent("second");
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps the popover pinned when its disclosure is detached", async () => {
  await click(q.button("Pin popover to first trigger"));
  await click(q.button("Detach popover trigger"));

  expect(q.dialog("Pinned popover details")).toBeVisible();
  expect(q.status("Pinned popover current anchor")).toHaveTextContent("first");
});

// https://github.com/ariakit/ariakit/issues/8906
test("keeps the combobox popover pinned when its input is detached", async () => {
  await click(q.button("Pin combobox to first input"));
  await click(q.button("Detach combobox input"));

  expect(q.listbox("Pinned combobox items")).toBeVisible();
  expect(q.status("Pinned combobox current anchor")).toHaveTextContent("first");
});

// https://github.com/ariakit/ariakit/issues/8906
test("preserves ComboboxAnchor when ComboboxSelect is replaced", async () => {
  const anchor = q.status("Replaced select current anchor");
  expect(anchor).toHaveTextContent("explicit");

  await click(q.button("Replace select"));
  await click(q.combobox("Replaced select"));

  expect(q.listbox("Replaced select items")).toBeVisible();
  expect(anchor).toHaveTextContent("explicit");
});
