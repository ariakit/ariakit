import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

const modifier = navigator.platform.startsWith("Mac") ? "Meta" : "Control";

function undo() {
  return userEvent.keyboard(`{${modifier}>}z{/${modifier}}`);
}

function redo() {
  return userEvent.keyboard(`{${modifier}>}{Shift>}z{/Shift}{/${modifier}}`);
}

function options() {
  return page
    .getByRole("option")
    .elements()
    .map((el) => el.textContent);
}

test("initial state", async () => {
  await expect
    .element(page.getByRole("listbox", { name: "Tags" }))
    .toBeVisible();
  await expect.element(page.getByRole("option")).toHaveLength(2);
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("option", { name: "React" }))
    .toBeVisible();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toBeVisible();
});

test("renders the tags inside the listbox and the input outside it", async () => {
  const tagList = page.getByRole("listbox", { name: "Tags" });
  await expect
    .element(tagList)
    .toContainElement(page.getByRole("option", { name: "JavaScript" }));
  await expect
    .element(tagList)
    .toContainElement(page.getByRole("option", { name: "React" }));
  await expect.element(tagList).not.toHaveAttribute("aria-owns");
  // The listbox role accepts only options as children, so the input must be a
  // sibling of the tag list rather than a descendant of it.
  await expect
    .element(tagList)
    .not.toContainElement(page.getByRole("textbox", { name: "Tags" }));
});

test("labels the control, the tag list and the input", async () => {
  // The tags and the input are separate widgets, so the control groups them and
  // the label names all three.
  const control = page.getByRole("group", { name: "Tags" });
  await expect
    .element(control)
    .toContainElement(page.getByRole("listbox", { name: "Tags" }));
  await expect
    .element(control)
    .toContainElement(page.getByRole("textbox", { name: "Tags" }));
});

test("click on tag", async () => {
  await page.getByRole("option", { name: "JavaScript" }).click();
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toHaveFocus();
});

test("remove tag by clicking on remove button", async () => {
  const tag = page.getByRole("option", { name: "JavaScript" });
  await tag.getByCss("[aria-label^=Press]").click();
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .not.toBeInTheDocument();
});

test("remove tag by pressing Delete", async () => {
  await page.getByRole("option", { name: "JavaScript" }).click();
  await userEvent.keyboard("{Delete}");
  await expect
    .element(page.getByRole("option", { name: "React" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .not.toBeInTheDocument();
});

test("remove tag by pressing Backspace on the tag", async () => {
  await page.getByRole("option", { name: "React" }).click();
  await userEvent.keyboard("{Backspace}");
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "React" }))
    .not.toBeInTheDocument();
});

test("remove tag by pressing Backspace on the textbox", async () => {
  await page.getByRole("textbox", { name: "Tags" }).click();
  await expect.element(page.getByRole("option")).toHaveLength(2);
  await userEvent.keyboard("{Backspace}");
  await expect.element(page.getByRole("textbox")).toHaveFocus();
  await expect
    .element(page.getByRole("option", { name: "React" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toBeInTheDocument();
});

test("add tags by typing", async () => {
  await userEvent.tab();
  await userEvent.keyboard("abc ");
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveValue("");
  await expect.element(page.getByRole("option")).toHaveLength(3);
  await userEvent.keyboard("def, ghi;");
  await expect.element(page.getByRole("option")).toHaveLength(5);
  await expect.element(page.getByRole("option", { name: "abc" })).toBeVisible();
  await expect.element(page.getByRole("option", { name: "def" })).toBeVisible();
  await expect.element(page.getByRole("option", { name: "ghi" })).toBeVisible();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveValue("");
  // Move focus between tag list elements
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("option", { name: "ghi" })).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("option", { name: "def" })).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
});

test("add tags after typing delimiters", async () => {
  await userEvent.tab();
  await userEvent.keyboard(", ghi");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard("abc def");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard(",");
  await expect.poll(options).toEqual(["JavaScript", "React", "abc def", "ghi"]);
});

test("move focus between tag list elements", async () => {
  await userEvent.tab();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("option", { name: "React" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toHaveFocus();
  // Type while focused an a tag
  await userEvent.keyboard("TypeScript");
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveValue("TypeScript");
  // Move focus to the first tag
  await userEvent.keyboard("{Home}");
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveValue("TypeScript");
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveSelection("TypeScript");
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("option", { name: "React" }))
    .toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toHaveFocus();
  // Do not loop
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("option", { name: "JavaScript" }))
    .toHaveFocus();
});

test("undo/redo removing tags", async () => {
  const tag = page.getByRole("option", { name: "React" });
  await tag.getByCss("[aria-label^=Press]").click();
  await expect.poll(options).toEqual(["JavaScript"]);
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await undo();
  await expect.poll(options).toEqual(["JavaScript", "React"]);
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await userEvent.keyboard("{Home}");
  await userEvent.keyboard("{Delete}");
  await expect.poll(options).toEqual(["React"]);
  await undo();
  await expect.poll(options).toEqual(["JavaScript", "React"]);
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await redo();
  await expect.poll(options).toEqual(["React"]);
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
});

test("undo/redo typing", async () => {
  await userEvent.tab();
  await userEvent.keyboard("abc def ghi ");
  await expect
    .poll(options)
    .toEqual(["JavaScript", "React", "abc", "def", "ghi"]);
  await userEvent.keyboard("{Backspace}");
  await expect.poll(options).toEqual(["JavaScript", "React", "abc", "def"]);
  await userEvent.keyboard("{Backspace}");
  await expect.poll(options).toEqual(["JavaScript", "React", "abc"]);
  await undo();
  await expect.poll(options).toEqual(["JavaScript", "React", "abc", "def"]);
  await undo();
  await expect
    .poll(options)
    .toEqual(["JavaScript", "React", "abc", "def", "ghi"]);
  await undo();
  await expect.poll(options).toEqual(["JavaScript", "React", "abc", "def"]);
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("textbox", { name: "Tags" }))
    .toHaveValue("ghi");
  await userEvent.keyboard("jkl ");
  await expect
    .poll(options)
    .toEqual(["JavaScript", "React", "abc", "def", "ghijkl"]);
  // Redo does nothing since we changed the state after undo
  await redo();
  await expect
    .poll(options)
    .toEqual(["JavaScript", "React", "abc", "def", "ghijkl"]);
  await expect.element(page.getByRole("textbox")).toHaveValue("");
  await undo();
  await expect.poll(options).toEqual(["JavaScript", "React", "abc", "def"]);
  await expect.element(page.getByRole("textbox")).toHaveValue("ghijkl");
  await undo();
  await expect.poll(options).toEqual(["JavaScript", "React", "abc", "def"]);
  await expect.element(page.getByRole("textbox")).toHaveValue("ghi");
  await undo();
  await expect.poll(options).toEqual(["JavaScript", "React", "abc"]);
  await expect.element(page.getByRole("textbox")).toHaveValue("def");
  await redo();
  await expect.poll(options).toEqual(["JavaScript", "React", "abc", "def"]);
  await expect.element(page.getByRole("textbox")).toHaveValue("ghi ");
  await redo();
  await expect.poll(options).toEqual(["JavaScript", "React", "abc", "def"]);
  await expect.element(page.getByRole("textbox")).toHaveValue("ghijkl ");
  await redo();
  await expect
    .poll(options)
    .toEqual(["JavaScript", "React", "abc", "def", "ghijkl"]);
  await expect.element(page.getByRole("textbox")).toHaveValue("");
});
