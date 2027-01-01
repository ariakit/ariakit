import { Checkbox, CheckboxProvider, Group, GroupLabel } from "@ariakit/react";
import {
  checkbox,
  checkboxField,
  checkboxGroup,
  checkboxGroupLabel,
} from "@ariakit/ui/styles/checkbox";
import { useState } from "react";

const allFruits = ["apple", "orange", "mango"];

export default function Example() {
  const [fruits, setFruits] = useState(["apple"]);
  const allChecked = fruits.length === allFruits.length;
  return (
    <Group {...checkboxGroup.jsx()}>
      <GroupLabel {...checkboxGroupLabel.jsx()}>
        Your favorite fruits
      </GroupLabel>
      <label {...checkboxField.jsx()}>
        <Checkbox
          checked={allChecked || (fruits.length > 0 && "mixed")}
          onChange={() => setFruits(allChecked ? [] : allFruits)}
          {...checkbox.jsx()}
        />{" "}
        All fruits
      </label>
      <CheckboxProvider value={fruits} setValue={setFruits}>
        <label {...checkboxField.jsx({ className: "ms-[1.4375em]" })}>
          <Checkbox value="apple" {...checkbox.jsx()} /> Apple
        </label>
        <label {...checkboxField.jsx({ className: "ms-[1.4375em]" })}>
          <Checkbox value="orange" {...checkbox.jsx()} /> Orange
        </label>
        <label {...checkboxField.jsx({ className: "ms-[1.4375em]" })}>
          <Checkbox value="mango" {...checkbox.jsx()} /> Mango
        </label>
      </CheckboxProvider>
    </Group>
  );
}
