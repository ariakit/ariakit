/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Checkbox,
  CheckboxField,
  CheckboxLabel,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { useState } from "react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

const fruits = ["Apples", "Pears"];

function FruitCheckboxes() {
  const [checked, setChecked] = useState(["Apples"]);
  const all = checked.length === fruits.length;
  return (
    <div className="grid gap-2">
      <CheckboxField
        data-part="all"
        checked={all || (checked.length > 0 && "mixed")}
        onChange={() => setChecked(all ? [] : fruits)}
      >
        <CheckboxLabel>All fruits</CheckboxLabel>
      </CheckboxField>
      {fruits.map((fruit) => (
        <div key={fruit} className="ps-6">
          <CheckboxField
            checked={checked.includes(fruit)}
            onChange={(event) => {
              const others = checked.filter((name) => name !== fruit);
              setChecked(
                event.currentTarget.checked ? [...others, fruit] : others,
              );
            }}
          >
            <CheckboxLabel>{fruit}</CheckboxLabel>
          </CheckboxField>
        </div>
      ))}
    </div>
  );
}

export default function CheckboxHeardDetail() {
  return (
    <HeardRows label="What a screen reader reads for three checkboxes">
      <HeardRow
        element={
          <CheckboxField>
            <CheckboxLabel>I agree</CheckboxLabel>
          </CheckboxField>
        }
        selector="input"
        longest={{ name: "I agree", role: "checkbox", states: ["not checked"] }}
      >
        The text in the <Code>label</Code> is the name, and a click on it works
        too.
      </HeardRow>
      <HeardRow
        element={<Checkbox aria-label="Select invoice 1042" />}
        selector="input"
        longest={{
          name: "Select invoice 1042",
          role: "checkbox",
          states: ["not checked"],
        }}
      >
        Without visible text, such as in the row of a table, it needs an{" "}
        <Code>aria-label</Code>.
      </HeardRow>
      <HeardRow
        element={<FruitCheckboxes />}
        selector="[data-part=all]"
        longest={{
          name: "All fruits",
          role: "checkbox",
          states: ["partly checked"],
        }}
      >
        With <Code>checked="mixed"</Code>, people hear that only some of the
        fruits are checked.
      </HeardRow>
    </HeardRows>
  );
}
