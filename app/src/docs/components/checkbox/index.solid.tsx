import { Checkbox } from "@ariakit/solid";
import {
  checkbox,
  checkboxField,
  checkboxGroup,
  checkboxGroupLabel,
  checkboxList,
} from "@ariakit/ui/styles/checkbox";

export default function Example() {
  return (
    <fieldset {...checkboxGroup.html()}>
      <legend {...checkboxGroupLabel.html()}>Show on calendar</legend>
      <div {...checkboxList.html()}>
        <label {...checkboxField.html()}>
          <Checkbox defaultChecked {...checkbox.html()} />
          Weekends
        </label>
        <label {...checkboxField.html()}>
          <Checkbox {...checkbox.html()} />
          Declined events
        </label>
      </div>
    </fieldset>
  );
}
