import { Checkbox, Group, GroupLabel } from "@ariakit/react";
import {
  checkbox,
  checkboxField,
  checkboxGroup,
  checkboxGroupLabel,
} from "@ariakit/ui/styles/checkbox";

export default function Example() {
  return (
    <Group {...checkboxGroup.jsx()}>
      <GroupLabel {...checkboxGroupLabel.jsx()}>Email me about</GroupLabel>
      <label {...checkboxField.jsx()}>
        <Checkbox defaultChecked {...checkbox.jsx()} /> Comments
      </label>
      <label {...checkboxField.jsx()}>
        <Checkbox {...checkbox.jsx()} /> Mentions
      </label>
      <label {...checkboxField.jsx()}>
        <Checkbox {...checkbox.jsx()} /> New followers
      </label>
    </Group>
  );
}
