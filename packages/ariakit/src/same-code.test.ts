import { expect, test } from "vitest";
import { isSameCode } from "./same-code.ts";

const code = `import { cv } from "clava";

/** The styles. */
export const a = cv({ class: ["b c", "d"], variants: { $e: "f" } });

export function A(props: AProps) {
  return (
    <a {...props}>
      Some text and <b>more</b> of it
    </a>
  );
}
`;

const css = `/* It's the
  first one, isn't it? */
@utility ui-a {
  &[data-text] {
    content: "a  b";
    margin: 0 1px, 2px;
    top: max(3px, 4 * 1px);
  }
  &[type="text"],
  /* It isn't one either. */
  &:is(a, b),
  & > p + b {
    color: #FFF;
    top: 0;
    @media (width >= 1px) {
      @apply [&>a]:p-1 size-(--size,1);
    }
  }
}
`;

test.each([
  ["the same text", code],
  ["tabs", code.replaceAll("  ", "\t")],
  ["single quotes", code.replaceAll('"', "'")],
  ["no semicolons", code.replaceAll(";", "")],
  ["a comma after the last item", code.replace('"d"]', '"d",]')],
  ["no brackets", code.replace("(\n    <a", "<a").replace("</a>\n  )", "</a>")],
  [
    "a space at the end of a line",
    code.replace("text and <b>", 'text and{" "}\n      <b>'),
  ],
  ["a property in quotes", code.replace("class:", '"class":')],
  [
    "other line breaks",
    code
      .replace("({ class", "({\n  class")
      .replace("text and <b>", "text\n      and <b>"),
  ],
])("%s are only another format of code", (_name, text) => {
  expect(isSameCode("a.tsx", text, code)).toBe(true);
});

test.each([
  ["a string", code.replace("b c", "bc")],
  ["the space in a string", code.replace("b c", "b  c")],
  ["the text of an element", code.replace("<b>more", "<b> more")],
  ["a space without a line break", code.replace("Some", "\u00a0Some")],
  ["the space next to an element", code.replace("and <b>", "and<b>")],
  ["a comment", code.replace("The styles", "My styles")],
  ["the place of a comment", code.replace(/(\/\*.*\n)(.*\n)/, "$2$1")],
  ["the order", code.replace('"b c", "d"', '"d", "b c"')],
  ["a type", code.replace("AProps", "BProps")],
  ["a string as an own child", code.replace("<b>more", '<b>{"more"}')],
  ["a syntax error", code.replace("AProps)", "AProps")],
])("%s is an edit of code", (_name, text) => {
  expect(text).not.toBe(code);
  expect(isSameCode("a.tsx", text, code)).toBe(false);
});

test.each([
  ["tabs", css.replaceAll("  ", "\t").replace("a\tb", "a  b")],
  ["single quotes", css.replaceAll('"', "'")],
  ["other line breaks", css.replace(", 2px", ",\n      2px")],
  ["a selector in the format of VS Code", css.replace("& > p + b", "&>p+b")],
  ["a space after a comma in a class", css.replace("size,1", "size, 1")],
  ["classes on two lines", css.replace("p-1 size", "p-1\n        size")],
  ["a condition without spaces", css.replace("(width >= 1px)", "(width>=1px)")],
  [
    "a list on more lines",
    css.replace(":is(a, b)", ":is(\n    a,\n    b\n  )"),
  ],
  ["a function on more lines", css.replace("max(3px,", "max(\n      3px,")],
  ["no quotes in a selector", css.replace('"text"', "text")],
  ["no last semicolon", css.replace("4 * 1px);", "4 * 1px)")],
  ["a color in small letters", css.replace("#FFF", "#fff")],
])("%s are only another format of CSS", (_name, text) => {
  expect(text).not.toBe(css);
  expect(isSameCode("a.css", text, css)).toBe(true);
});

test.each([
  ["a descendant", css.replace("&[data-text]", "& [data-text]")],
  ["the space in a string", css.replace("a  b", "a b")],
  ["a space next to a sign in a string", css.replace("a  b", "a  b /")],
  ["two values", css.replace("0 1px", "01px")],
  ["another place in a selector", css.replace("& > p", "& p")],
  ["a space in a class", css.replace("[&>a]", "[& > a]")],
  ["a letter after a quote", css.replace('"text"', '"tex"t')],
  ["another value", css.replace("2px", "3px")],
  ["a wrong sign", css.replace("top:", ":top:")],
  ["a new line", css.replace("margin", "top: 0;\n    margin")],
  ["`!important`", css.replace("2px;", "2px !important;")],
  ["a comment", css.replace("margin:", "margin /* mine */:")],
  ["a syntax error", css.replace("  }\n", "")],
])("%s is an edit of CSS", (_name, text) => {
  expect(text).not.toBe(css);
  expect(isSameCode("a.css", text, css)).toBe(false);
});

test.each([
  ["an escaped space", ".a\\ .b {}", ".a\\  .b {}"],
  ["an address", "a { b: url(data:c, d); }", "a { b: url(data:c,d); }"],
  ["the number of a sign", ".\\31 a {}", ".\\31  a {}"],
  ["the letter of an attribute", '[a="on"i] {}', "[a=oni] {}"],
])("a space next to %s has a meaning in CSS", (_name, a, b) => {
  expect(isSameCode("a.css", a, b)).toBe(false);
});
