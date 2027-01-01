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
} from "@ariakit/ui/styles/radio";

export default function Example() {
  return (
    <RadioProvider>
      <RadioGroup {...radioGroup.jsx()}>
        <RadioGroupLabel {...radioGroupLabel.jsx()}>
          Favorite fruit
        </RadioGroupLabel>
        <label {...radioField.jsx()}>
          <Radio value="apple" {...radio.jsx()} /> Apple
        </label>
        <label {...radioField.jsx()}>
          <Radio value="orange" {...radio.jsx()} /> Orange
        </label>
        <label {...radioField.jsx()}>
          <Radio value="watermelon" {...radio.jsx()} /> Watermelon
        </label>
      </RadioGroup>
    </RadioProvider>
  );
}
