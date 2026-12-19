import { click, dispatch, press, q, type } from "@ariakit/test";
import { getTextboxSelection } from "@ariakit/utils";
import { expect, test } from "vitest";

function getSelectionText(element: HTMLElement | HTMLInputElement | null) {
  if (!element) return null;
  const { start, end } = getTextboxSelection(element);
  const content =
    "value" in element ? element.value : (element.textContent ?? "");
  const selectionValue = content.slice(start, end);
  return selectionValue;
}

function undo() {
  return press("z", null, { ctrlKey: true });
}

function redo() {
  return press("y", null, { ctrlKey: true });
}

function options() {
  return q.option.all().map((el) => el.textContent);
}

test("initial state", async () => {
  expect(q.listbox("Tags")).toBeVisible();
  expect(q.option.all()).toHaveLength(2);
  expect(q.option("JavaScript")).toBeVisible();
  expect(q.option("React")).toBeVisible();
  expect(q.textbox("Tags")).toBeVisible();
});

test("renders the tags inside the listbox and the input outside it", async () => {
  const tagList = q.listbox("Tags");
  expect(tagList).toContainElement(q.option("JavaScript"));
  expect(tagList).toContainElement(q.option("React"));
  expect(tagList).not.toHaveAttribute("aria-owns");
  // The listbox role accepts only options as children, so the input must be a
  // sibling of the tag list rather than a descendant of it.
  expect(tagList).not.toContainElement(q.textbox("Tags"));
});

test("labels the control, the tag list and the input", async () => {
  // The tags and the input are separate widgets, so the control groups them and
  // the label names all three.
  const control = q.group("Tags");
  expect(control).toContainElement(q.listbox("Tags"));
  expect(control).toContainElement(q.textbox("Tags"));
});

test("click on tag", async () => {
  await click(q.option("JavaScript"));
  expect(q.option("JavaScript")).toHaveFocus();
});

test("remove tag by clicking on remove button", async () => {
  const tag = q.option("JavaScript");
  await click(tag.querySelector("[aria-label^=Press]"));
  expect(q.textbox()).toHaveFocus();
  expect(q.option.maybe("JavaScript")).not.toBeInTheDocument();
});

test("remove tag by pressing Delete", async () => {
  await click(q.option("JavaScript"));
  await press.Delete();
  expect(q.option("React")).toHaveFocus();
  expect(q.option.maybe("JavaScript")).not.toBeInTheDocument();
});

test("remove tag by pressing Backspace on the tag", async () => {
  await click(q.option("React"));
  await press.Backspace();
  expect(q.option("JavaScript")).toHaveFocus();
  expect(q.option.maybe("React")).not.toBeInTheDocument();
});

test("remove tag by pressing Backspace on the textbox", async () => {
  await click(q.textbox("Tags"));
  expect(q.option.all()).toHaveLength(2);
  await press.Backspace();
  expect(q.textbox()).toHaveFocus();
  expect(q.option.maybe("React")).not.toBeInTheDocument();
  expect(q.option("JavaScript")).toBeInTheDocument();
});

test("add tags by typing", async () => {
  await press.Tab();
  await type("abc ");
  expect(q.textbox("Tags")).toHaveFocus();
  expect(q.textbox("Tags")).toHaveValue("");
  expect(q.option.all()).toHaveLength(3);
  await type("def, ghi;");
  expect(q.option.all()).toHaveLength(5);
  expect(q.option("abc")).toBeVisible();
  expect(q.option("def")).toBeVisible();
  expect(q.option("ghi")).toBeVisible();
  expect(q.textbox("Tags")).toHaveFocus();
  expect(q.textbox("Tags")).toHaveValue("");
  // Move focus between tag list elements
  await press.ArrowLeft();
  expect(q.option("ghi")).toHaveFocus();
  await press.ArrowLeft();
  expect(q.option("def")).toHaveFocus();
  await press.Home();
  expect(q.option("JavaScript")).toHaveFocus();
  await press.End();
  expect(q.textbox("Tags")).toHaveFocus();
});

test("add tags after typing delimiters", async () => {
  await press.Tab();
  await type(", ghi");
  await press.ArrowLeft();
  await press.ArrowLeft();
  await press.ArrowLeft();
  await press.ArrowLeft();
  await press.ArrowLeft();
  await type("abc def");
  await press.ArrowRight();
  await press.ArrowRight();
  await press.ArrowRight();
  await press.ArrowRight();
  await press.ArrowRight();
  await type(",");
  expect(options()).toEqual(["JavaScript", "React", "abc def", "ghi"]);
});

test("move focus between tag list elements", async () => {
  await press.Tab();
  expect(q.textbox("Tags")).toHaveFocus();
  await press.ArrowLeft();
  expect(q.option("React")).toHaveFocus();
  await press.ArrowLeft();
  expect(q.option("JavaScript")).toHaveFocus();
  // Type while focused an a tag
  await type("TypeScript");
  expect(q.textbox("Tags")).toHaveFocus();
  expect(q.textbox("Tags")).toHaveValue("TypeScript");
  // Move focus to the first tag
  await press.Home();
  expect(q.option("JavaScript")).toHaveFocus();
  await press.End();
  expect(q.textbox("Tags")).toHaveFocus();
  expect(q.textbox("Tags")).toHaveValue("TypeScript");
  expect(getSelectionText(q.textbox("Tags"))).toBe("TypeScript");
  await press.ArrowLeft();
  expect(q.option("React")).toHaveFocus();
  await press.ArrowUp();
  expect(q.option("JavaScript")).toHaveFocus();
  // Do not loop
  await press.ArrowLeft();
  expect(q.option("JavaScript")).toHaveFocus();
});

test("undo/redo removing tags", async () => {
  const tag = q.option("React");
  await click(tag.querySelector("[aria-label^=Press]"));
  expect(options()).toEqual(["JavaScript"]);
  expect(q.textbox("Tags")).toHaveFocus();
  await undo();
  expect(options()).toEqual(["JavaScript", "React"]);
  expect(q.textbox("Tags")).toHaveFocus();
  await press.Home();
  await press.Delete();
  expect(options()).toEqual(["React"]);
  await undo();
  expect(options()).toEqual(["JavaScript", "React"]);
  expect(q.textbox("Tags")).toHaveFocus();
  await redo();
  expect(options()).toEqual(["React"]);
  expect(q.textbox("Tags")).toHaveFocus();
});

// https://github.com/ariakit/ariakit/issues/8904
test("undoes a typed duplicate without removing the previous tag", async () => {
  await press.Tab();
  await type("abc React ");
  const expected = ["JavaScript", "React", "abc"];
  expect(options()).toEqual(expected);
  expect(q.textbox("Tags")).toHaveValue("");
  await undo();
  expect(q.textbox("Tags")).toHaveValue("React");
  expect(options()).toEqual(expected);
  await redo();
  expect(q.textbox("Tags")).toHaveValue("");
  expect(options()).toEqual(expected);
});

// https://github.com/ariakit/ariakit/issues/8904
test.each([
  ["insertText", "", "React", ""],
  ["insertText", "", "Vue", ""],
  ["insertText", "", "Vue", "neo"],
  ["plain", "", "Vue", ""],
  ["plain", "Vue", "Vue", ""],
  ["plain", "", "Vue", "neo"],
] as const)(
  'undoes %s input changing "%s" to "%s %s"',
  async (event, draft, tag, tail) => {
    const input = q.textbox("Tags");
    const initial = ["JavaScript", "React"];
    const expected = tag === "React" ? initial : [...initial, tag];
    const value = `${tag} ${tail}`;
    await click(input);
    if (draft) {
      await type(draft);
    }
    if (event === "plain") {
      await dispatch.change(input, { target: { value } });
    } else {
      await dispatch.input(input, { target: { value }, inputType: event });
    }
    expect(options()).toEqual(expected);
    expect(input).toHaveValue(tail);
    await undo();
    expect(options()).toEqual(initial);
    expect(input).toHaveValue(draft || value);
    await undo();
    expect(input).toHaveValue("");
    await redo();
    expect(input).toHaveValue(draft || value);
    await redo();
    expect(options()).toEqual(expected);
    expect(input).toHaveValue(tail);
  },
);

test("undo/redo typing", async () => {
  await press.Tab();
  await type("abc def ghi ");
  expect(options()).toEqual(["JavaScript", "React", "abc", "def", "ghi"]);
  await press.Backspace();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def"]);
  await press.Backspace();
  expect(options()).toEqual(["JavaScript", "React", "abc"]);
  await undo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def"]);
  await undo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def", "ghi"]);
  await undo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def"]);
  expect(q.textbox("Tags")).toHaveFocus();
  expect(q.textbox("Tags")).toHaveValue("ghi");
  await type("jkl ");
  expect(options()).toEqual(["JavaScript", "React", "abc", "def", "ghijkl"]);
  // Redo does nothing since we changed the state after undo
  await redo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def", "ghijkl"]);
  expect(q.textbox()).toHaveValue("");
  await undo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def"]);
  expect(q.textbox()).toHaveValue("ghijkl");
  await undo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def"]);
  expect(q.textbox()).toHaveValue("ghi");
  await undo();
  expect(options()).toEqual(["JavaScript", "React", "abc"]);
  expect(q.textbox()).toHaveValue("def");
  await redo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def"]);
  expect(q.textbox()).toHaveValue("ghi ");
  await redo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def"]);
  expect(q.textbox()).toHaveValue("ghijkl ");
  await redo();
  expect(options()).toEqual(["JavaScript", "React", "abc", "def", "ghijkl"]);
  expect(q.textbox()).toHaveValue("");
});
