/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { getCodeMarks } from "./code-marks.ts";

const code = `const [open, setOpen] = useState(false);

const close = () => {
  setOpen(false);
};

<Dialog
  open={open}
  modal={false}
  onClose={() => setOpen(false)}
>
  <Button disabled onClick={close}>OK</Button>
  <Button
    disabled
    modal={false}
  />
</Dialog>`;

test("marks the line of a text that is a complete line", () => {
  expect(getCodeMarks(code, { words: ["open={open}", "<Dialog"] })).toEqual({
    lines: [8, 7],
    words: [],
  });
});

test("keeps the mark of a text that is a part of its line", () => {
  expect(getCodeMarks(code, { words: ["useState(false)"] })).toEqual({
    lines: [],
    words: [["useState(false)", 0]],
  });
});

test("marks each occurrence by its own line", () => {
  // The first one ends with a semicolon, and the second one is in a prop.
  expect(getCodeMarks(code, { words: ["setOpen(false)"] })).toEqual({
    lines: [4],
    words: [["setOpen(false)", 1]],
  });
  expect(getCodeMarks(code, { words: ["disabled"] })).toEqual({
    lines: [14],
    words: [["disabled", 0]],
  });
});

test("marks only the occurrences that the options name", () => {
  expect(getCodeMarks(code, { words: [["modal={false}", 1]] })).toEqual({
    lines: [15],
    words: [],
  });
});

test("keeps the marked lines, each one once", () => {
  expect(
    getCodeMarks(code, { lines: [1, 9], words: [["modal={false}", 0]] }),
  ).toEqual({ lines: [1, 9], words: [] });
  expect(getCodeMarks(code, {})).toEqual({ lines: [], words: [] });
});

test("keeps the mark of a text on more than one line", () => {
  const text = "open={open}\n  modal={false}";
  expect(getCodeMarks(code, { words: [text] })).toEqual({
    lines: [],
    words: [[text, 0]],
  });
});
