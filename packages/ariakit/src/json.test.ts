import { expect, test } from "vitest";
import { JsonError, parseJson } from "./json.ts";

function getError(text: string, options?: { comments?: boolean }) {
  try {
    parseJson(text, options);
  } catch (error) {
    if (error instanceof JsonError) return `${error.line}: ${error.message}`;
    throw error;
  }
  return null;
}

test.each([
  '{"a":[1,-2.5e3,true,false,null,"x"],"b":{"c":{}},"d":[]}',
  '"text with \\"quotes\\", \\u00e9, and \\\\"',
  " \r\n[\t1 ,\n2 ]\n",
  '{"__proto__":{"a":1},"constructor":2}',
])("parses %j as JSON.parse does", (text) => {
  expect(parseJson(text).value).toEqual(JSON.parse(text));
  expect(JSON.stringify(parseJson(text).value)).toBe(
    JSON.stringify(JSON.parse(text)),
  );
});

test("takes a mark for the byte order", () => {
  expect(parseJson('\uFEFF{"a":1}').value).toEqual({ a: 1 });
});

test("knows the line of each value", () => {
  const { getLine } = parseJson(
    '{\n  "a": 1,\n  "b": [\n    2,\n    3\n  ]\n}',
  );
  expect(getLine([])).toBe(1);
  expect(getLine(["a"])).toBe(2);
  expect(getLine(["b"])).toBe(3);
  expect(getLine(["b", 1])).toBe(5);
  // The closest value around one that is not there.
  expect(getLine(["b", 7, "x"])).toBe(3);
  expect(getLine(["c"])).toBe(1);
});

test.each([
  ["", "1: Expected a value, but found the end of the file"],
  ['{\n  "a": 1\n  "b": 2\n}', '3: Expected "," or "}", but found "b"'],
  ['{\n  "a": 1,\n}', "3: Expected a value after the comma, but found }"],
  ['{\n  "a"\n}', '3: Expected ":", but found }'],
  ["{\n  a: 1\n}", "2: Expected a name in double quotes, but found a"],
  ['{\n  "a": yes\n}', "2: Expected a value, but found yes"],
  ['{\n  "a": 1', '2: Expected "," or "}", but found the end of the file'],
  ["1\n2", "2: Expected the end of the file, but found 2"],
  ['{\n  "a": "x\n}', '2: The " is wrong here'],
  ['{\n  // No.\n  "a": 1\n}', "2: A comment is not allowed"],
  [
    '{\n<<<<<<< HEAD\n  "a": 1\n=======\n  "a": 2\n>>>>>>> main\n}',
    "2: There is a conflict from Git",
  ],
])("says the line of the error in %j", (text, error) => {
  expect(getError(text)).toBe(error);
});

test("takes comments and a last comma only when asked", () => {
  const text = `{
    // One.
    "a": "// no comment", /* Two,
    in two lines. */
    "b": [1, 2,],
  }`;
  const { value, getLine } = parseJson(text, { comments: true });
  expect(value).toEqual({ a: "// no comment", b: [1, 2] });
  expect(getLine(["b"])).toBe(5);
  expect(getError(text)).toBe("2: A comment is not allowed");
  expect(getError("{,}", { comments: true })).not.toBeNull();
});
