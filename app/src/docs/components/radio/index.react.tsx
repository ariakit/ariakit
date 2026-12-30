import {
  Radio,
  RadioGroup,
  RadioGroupLabel,
  RadioProvider,
} from "@ariakit/react";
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
      <RadioGroup {...radioGroup.jsx()}>
        <RadioGroupLabel {...radioGroupLabel.jsx()}>
          Default calendar view
        </RadioGroupLabel>
        <div {...radioList.jsx()}>
          <label {...radioField.jsx()}>
            <Radio value="day" {...radio.jsx()} />
            Day
          </label>
          <label {...radioField.jsx()}>
            <Radio value="week" {...radio.jsx()} />
            Week
          </label>
          <label {...radioField.jsx()}>
            <Radio value="month" {...radio.jsx()} />
            Month
          </label>
        </div>
      </RadioGroup>
    </RadioProvider>
  );
}
