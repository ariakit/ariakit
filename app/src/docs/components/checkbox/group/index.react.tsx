import { Checkbox, CheckboxProvider, Group, GroupLabel } from "@ariakit/react";
import {
  checkbox,
  checkboxField,
  checkboxGroup,
  checkboxGroupLabel,
} from "@ariakit/ui/styles/checkbox";
import { useState } from "react";

export default function Example() {
  const [fruits, setFruits] = useState(["apple"]);
  return (
    <Group {...checkboxGroup.jsx()}>
      <GroupLabel {...checkboxGroupLabel.jsx()}>
        Your favorite fruits
      </GroupLabel>
      <CheckboxProvider value={fruits} setValue={setFruits}>
        <label {...checkboxField.jsx()}>
          <Checkbox value="apple" {...checkbox.jsx()} /> Apple
        </label>
        <label {...checkboxField.jsx()}>
          <Checkbox value="orange" {...checkbox.jsx()} /> Orange
        </label>
        <label {...checkboxField.jsx()}>
          <Checkbox value="mango" {...checkbox.jsx()} /> Mango
        </label>
      </CheckboxProvider>
    </Group>
  );
}
