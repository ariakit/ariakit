import { Checkbox } from "@ariakit/react";
import { checkbox, checkboxField } from "@ariakit/ui/styles/checkbox";

export default function Example() {
  return (
    <label {...checkboxField.jsx()}>
      <Checkbox {...checkbox.jsx()} /> I agree to the terms and conditions
    </label>
  );
}
