import { expect, test } from "vitest";
import { hideText } from "./hide-text.ts";

/** The words that are code. A part that is not code has the word `no`. */
function getWords(text: string) {
  const { code } = hideText(text);
  expect(code).toHaveLength(text.length);
  return code.match(/\w+/g)?.join(" ") ?? "";
}

test("hides comments, strings, templates, and regular expressions", () => {
  const texts = [
    `a // no\nb /* no\nno */ c`,
    `a "no 'no' \\" no" b 'no "' c`,
    "a `no\nno ${b} no ${{ c: `no ${d}` }} \\` $no` e",
    "a = /no[/`]no\\/no/g; b = c / d / e; f(/no'/)",
  ];
  expect(texts.map(getWords)).toEqual([
    "a b c",
    "a b c",
    "a b c d e",
    "a b c d e f",
  ]);
});

test("a template without code in it looks like a string", () => {
  const text = "a(`no\nno`, 'no', `no ${b}`)";
  expect(hideText(text).code).toBe("a(`     `, '  ',       b  )");
});

test("reads the text between two tags", () => {
  const texts = [
    `<p>It's {a}</p>\n<b>:( {b}</b>`,
    `<p>src/*</p>;\na`,
    "<p>`</p>;\na",
    `<a href="no">{a / b}</a>;\n<br />;\nc`,
  ];
  expect(texts.map(getWords)).toEqual([
    "p It s a p b b b",
    "p src p a",
    "p p a",
    "a href a b a br c",
  ]);
});

test("finds where an import or export can start", () => {
  const getStarts = (text: string) =>
    hideText(text).starts.map(
      (start) => /\w+ (\w+)/.exec(text.slice(start))?.[1],
    );
  const text = `import a from "a"; import b from "b"
/* c */ import c from "c"
no.import = 1;
function no() {
  import no from "no";
}
const no = (<p>:) </p>); export d;
const no = <p>Don't</p>
export e;
const no = [
  import no;
];
export f;`;
  expect(getStarts(text)).toEqual(["a", "b", "c", "d", "e", "f"]);
});
