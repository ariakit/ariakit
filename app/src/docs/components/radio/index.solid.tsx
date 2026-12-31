import {
  Radio,
  RadioGroup,
  RadioGroupLabel,
  RadioProvider,
} from "@ariakit/solid";
import {
  radio,
  radioField,
  radioGroup,
  radioGroupLabel,
  radioList,
} from "@ariakit/ui/styles/radio";

export default function Example() {
  return (
    <RadioProvider defaultValue="week">
      <RadioGroup {...radioGroup.html()}>
        <RadioGroupLabel {...radioGroupLabel.html()}>
          Default calendar view
        </RadioGroupLabel>
        <div {...radioList.html()}>
          <label {...radioField.html()}>
            <Radio value="day" {...radio.html()} />
            Day
          </label>
          <label {...radioField.html()}>
            <Radio value="week" {...radio.html()} />
            Week
          </label>
          <label {...radioField.html()}>
            <Radio value="month" {...radio.html()} />
            Month
          </label>
        </div>
      </RadioGroup>
    </RadioProvider>
  );
}
