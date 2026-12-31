import { Checkbox } from "@ariakit/react";
import {
  checkbox,
  checkboxField,
  checkboxGroup,
  checkboxGroupLabel,
  checkboxList,
} from "@ariakit/ui/styles/checkbox";

export default function Example() {
  return (
    <fieldset {...checkboxGroup.jsx()}>
      <legend {...checkboxGroupLabel.jsx()}>Show on calendar</legend>
      <div {...checkboxList.jsx()}>
        <label {...checkboxField.jsx()}>
          <Checkbox defaultChecked {...checkbox.jsx()} />
          Weekends
        </label>
        <label {...checkboxField.jsx()}>
          <Checkbox {...checkbox.jsx()} />
          Declined events
        </label>
      </div>
    </fieldset>
  );
}
