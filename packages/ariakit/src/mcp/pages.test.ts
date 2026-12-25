import { expect, test } from "vitest";
import { getByteLength, splitText } from "./pages.ts";

test("a short text is one part", () => {
  expect(splitText("one\ntwo\n", 8)).toEqual(["one\ntwo\n"]);
  expect(splitText("", 8)).toEqual([""]);
});

test("a part ends at the end of a line", () => {
  expect(splitText("one\ntwo\nthree\n\nfour", 9)).toEqual([
    "one\ntwo\n",
    "three\n\n",
    "four",
  ]);
});

test("the limit counts bytes and not characters", () => {
  expect(splitText("ä\nö\nü\n", 6)).toEqual(["ä\nö\n", "ü\n"]);
});

test("a line that is too long ends between two characters", () => {
  expect(splitText("ab\n😀😀😀\ncd\n", 9)).toEqual([
    "ab\n",
    "😀😀",
    "😀\ncd\n",
  ]);
});

test("all parts together are the text", () => {
  const lines = Array.from({ length: 500 }, (_, i) => "ü😀x".repeat(i % 60));
  for (const text of [lines.join("\n"), `${lines.join("\r\n")}\r\n`]) {
    for (const maxBytes of [10, 100, 1000]) {
      const parts = splitText(text, maxBytes);
      expect(parts.join("")).toBe(text);
      expect(Math.max(...parts.map(getByteLength))).toBeLessThanOrEqual(
        maxBytes,
      );
    }
  }
});
