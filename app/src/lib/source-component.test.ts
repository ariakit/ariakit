/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { join } from "node:path";
import { expect, test } from "vitest";
import separator from "#app/docs/components/separator/index.react.tsx?source";
import separatorSolid from "#app/docs/components/separator/index.solid.tsx?source";
import breadcrumb from "#app/recipes/breadcrumb/index.react.tsx?source";
import { getComponentCode } from "./source-component.ts";

const UI_DIR = join(import.meta.dirname, "../../../packages/ariakit-ui/src");

// Component pages have few examples now, so these tests also call the function
// with the code of made-up examples. Their imports lead to real files, because
// the function reads which element a style component renders.
function getCode(lines: string[], files: Record<string, string> = {}) {
  const content = lines.join("\n");
  const paths = [...content.matchAll(/"@ariakit\/ui\/([^"]+)"/g)].map(
    ([, path = ""]) => path,
  );
  const imports = Object.fromEntries(
    paths.map((path) => {
      const extension = path.startsWith("styles/") ? "ts" : "tsx";
      return [`@ariakit/ui/${path}`, join(UI_DIR, `${path}.${extension}`)];
    }),
  );
  return getComponentCode({
    file: "index.react.tsx",
    content,
    imports: { ...imports, ...files },
  });
}

test("shows only the elements of a component page example", () => {
  const code = [
    "<div>",
    "  Item",
    '  <Separator orientation="horizontal" />',
    "  Item",
    "</div>",
  ].join("\n");
  expect(separator.componentCode).toBe(code);
  expect(separatorSolid.componentCode).toBe(code);
  // The CLI and the MCP server copy the whole example.
  expect(separator.code).toContain("export default function Example");
  expect(breadcrumb.componentCode).toBeUndefined();
});

test("shows the elements that style components render", () => {
  const code = getCode([
    'import * as ak from "@ariakit/react";',
    'import { Dialog, DialogProvider, DialogScroller } from "@ariakit/ui/components/dialog.ariakit.react";',
    'import { Frame as Box } from "@ariakit/ui/components/frame.ariakit.react";',
    'import { button } from "@ariakit/ui/styles/button";',
    "",
    "export default function Example() {",
    "  return (",
    "    <DialogProvider defaultOpen>",
    '      <ak.Button {...button.jsx({})} type="submit" style={{ color: "red" }}>Save</ak.Button>',
    '      <button {...button.jsx({})} type="button">Cancel</button>',
    '      <Dialog $rounded="xl" className="grid" modal={false} />',
    "      <Box $p={4} render={<section />}>Text</Box>",
    "      <Box {...getProps()}>Text</Box>",
    "      <DialogScroller {...getProps()}>Text</DialogScroller>",
    "    </DialogProvider>",
    "  );",
    "}",
  ]);
  expect(code).toBe(
    [
      "<DialogProvider defaultOpen>",
      '      <Button type="submit">Save</Button>',
      '      <button type="button">Cancel</button>',
      "      <Dialog modal={false} />",
      "      <Role.div render={<section />}>Text</Role.div>",
      // The props can have the render prop too.
      "      <Role.div {...getProps()}>Text</Role.div>",
      // This one renders a div without Role.
      "      <div {...getProps()}>Text</div>",
      "    </DialogProvider>",
    ].join("\n"),
  );
});

test("leaves out the elements that are there only for styles", () => {
  const code = getCode([
    'import { Button, Portal } from "@ariakit/react";',
    'import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";',
    'import { Frame } from "@ariakit/ui/components/frame.ariakit.react";',
    'import { button } from "@ariakit/ui/styles/button";',
    "",
    "export default function Example() {",
    "  return (",
    '    <div className="grid">',
    "      <Button {...button.jsx({})}>",
    "        <ButtonSlot>",
    "          <span {...button.jsx({})}>",
    "            <svg />",
    "          </span>",
    "        </ButtonSlot>",
    "        Undo",
    "      </Button>",
    "      <Frame $p={4}> Text</Frame>",
    "      <ButtonSlot aria-hidden>On</ButtonSlot>",
    "      <div>Plain</div>",
    '      <p className="grid">Paragraph</p>',
    "      <Portal>{open && <Frame>Message</Frame>}</Portal>",
    "      <Portal>{open && <Frame><p>Message</p></Frame>}</Portal>",
    "    </div>",
    "  );",
    "}",
  ]);
  expect(code).toBe(
    [
      // The function has to return one element.
      "<div>",
      "      <Button>",
      "        <svg />",
      "        Undo",
      "      </Button>",
      "       Text",
      // An attribute can have a meaning.
      "      <span aria-hidden>On</span>",
      // This one has no styles, so it has another purpose.
      "      <div>Plain</div>",
      "      <p>Paragraph</p>",
      // The expression has to give an element, not text.
      "      <Portal>{open && <div>Message</div>}</Portal>",
      "      <Portal>{open && <p>Message</p>}</Portal>",
      "    </div>",
    ].join("\n"),
  );
});

test("leaves out style elements around the one element of an example", () => {
  const getWrappedCode = (...lines: string[]) =>
    getCode([
      'import { Button } from "@ariakit/react";',
      "",
      "export default function Example() {",
      "  return (",
      '    <div className="grid">',
      '      <div className="flex">',
      ...lines,
      "      </div>",
      "    </div>",
      "  );",
      "}",
    ]);
  expect(getWrappedCode("<Button>Save</Button>")).toBe("<Button>Save</Button>");
  // One of the two stays, because a function can't return two elements.
  expect(getWrappedCode("<Button>Save</Button>", "<Button>Undo</Button>")).toBe(
    "<div>\n<Button>Save</Button>\n<Button>Undo</Button>\n      </div>",
  );
});

test("keeps the statements that the elements use", () => {
  const code = getCode([
    '"use client";',
    'import * as ak from "@ariakit/react";',
    'import { button } from "@ariakit/ui/styles/button";',
    'import { useState } from "react";',
    "",
    'const title = "Success";',
    "const heading = getHeading();",
    'const unused = "Other";',
    "",
    'function getHeading(): ak.DialogProps["title"] {',
    "  return title;",
    "}",
    "",
    "export default function Example() {",
    "  // The dialog starts closed.",
    "  const [open, setOpen] = useState(false);",
    '  const className = "grid";',
    "  return (",
    "    <ak.Dialog open={open} className={className} {...button.jsx({})}>",
    "      {heading}",
    "    </ak.Dialog>",
    "  );",
    "}",
  ]);
  expect(code).toBe(
    [
      'const title = "Success";',
      "const heading = getHeading();",
      "",
      'function getHeading(): DialogProps["title"] {',
      "  return title;",
      "}",
      "  // The dialog starts closed.",
      "  const [open, setOpen] = useState(false);",
      "",
      "<Dialog open={open}>",
      "      {heading}",
      "    </Dialog>",
    ].join("\n"),
  );
});

// The code would be wrong without what these components add to their element.
for (const [name, file] of [
  // A label around the checkbox.
  ["CheckboxField", "checkbox"],
  // A default text in the element.
  ["ComboboxEmpty", "combobox"],
  // A bar and a separator, which are props of its own.
  ["Button", "button"],
  // An attribute.
  ["ButtonBar", "button"],
] as const) {
  test(`refuses an example with ${name}, which adds more than styles`, () => {
    const lines = [
      `import { ${name} } from "@ariakit/ui/components/${file}.ariakit.react";`,
      `export default function Example() { return <${name}>Text</${name}>; }`,
    ];
    expect(() => getCode(lines)).toThrow(`can't tell that ${name} of`);
  });
}

test("keeps a variable with the name of an element", () => {
  const code = getCode([
    'import { InputLabel } from "@ariakit/ui/components/input.ariakit.react";',
    'const label = "Name";',
    "export default function Example() {",
    "  return <InputLabel>{label}</InputLabel>;",
    "}",
  ]);
  expect(code).toBe('const label = "Name";\n\n<label>{label}</label>');
});

test("keeps the variables in the names of properties", () => {
  const code = getCode([
    'const key = "title";',
    "export default function Example() {",
    '  return <div {...{ [key]: "Text" }} />;',
    "}",
  ]);
  expect(code).toBe('const key = "title";\n\n<div {...{ [key]: "Text" }} />');
});

// The page doesn't show other files, so the code would not have the name.
for (const line of [
  'import { data } from "./data.ts";',
  'import data from "./data.ts";',
  'import * as data from "@ariakit/ui/components/frame.ariakit.react";',
]) {
  test(`refuses an example that uses a name of another file: ${line}`, () => {
    const lines = [
      line,
      "export default function Example() { return <div>{data.text}</div>; }",
    ];
    const files = { "./data.ts": "/data.ts" };
    expect(() => getCode(lines, files)).toThrow("it uses data from");
  });
}

test("refuses an example that it can't simplify", () => {
  expect(() =>
    getCode([
      'import { button } from "@ariakit/ui/styles/button";',
      "export default function Example() { return <a title={button.jsx()} />; }",
    ]),
  ).toThrow("uses button of @ariakit/ui");
  // Without the whole spread, the code would lose the type.
  expect(() =>
    getCode([
      'import { button } from "@ariakit/ui/styles/button";',
      "export default function Example() {",
      '  return <button {...{ ...button.jsx({}), type: "submit" }} />;',
      "}",
    ]),
  ).toThrow("uses button of @ariakit/ui");
  // The code has both names in one scope.
  expect(() =>
    getCode([
      'const label = "Outer";',
      "export default function Example() {",
      '  const label = "Inner";',
      "  return <div>{label}</div>;",
      "}",
    ]),
  ).toThrow("it declares label inside and outside");
  expect(() =>
    getCode([
      'import * as ak from "@ariakit/react";',
      "export default function Example() {",
      '  const ak = { title: "Text" };',
      "  return <div>{ak.title}</div>;",
      "}",
    ]),
  ).toThrow("it declares ak inside and outside");
  // The code would have a Checkbox that renders itself.
  expect(() =>
    getCode([
      'import * as ak from "@ariakit/react";',
      "function Checkbox(props: ak.CheckboxProps) {",
      "  return <ak.Checkbox {...props} />;",
      "}",
      "export default function Example() { return <Checkbox />; }",
    ]),
  ).toThrow("it uses the name Checkbox");
  // The code would have the same name for the icon and for the menu.
  expect(() =>
    getCode([
      'import * as ak from "@ariakit/react";',
      'import { Menu } from "@tabler/icons-react";',
      "export default function Example() { return <ak.Menu><Menu /></ak.Menu>; }",
    ]),
  ).toThrow("it uses the name Menu");
  expect(() =>
    getCode([
      'import * as ak from "@ariakit/react";',
      "export default function Example() {",
      '  return ["Text"].map((Tab) => <ak.Tab key={Tab}>{Tab}</ak.Tab>);',
      "}",
    ]),
  ).toThrow("it uses the name Tab");
  expect(() => getCode(["export const Example = () => <div />;"])).toThrow(
    "its default export isn't a function",
  );
  expect(() =>
    getCode(["export default function Example({ open }) { return <div />; }"]),
  ).toThrow("its default export has props");
  expect(() =>
    getCode([
      "export default function Example() {",
      "  if (window.closed) return null;",
      "  return <div />;",
      "}",
    ]),
  ).toThrow("it has a statement");
});
