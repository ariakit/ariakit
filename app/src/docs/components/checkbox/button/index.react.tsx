import { Checkbox, CheckboxCheck } from "@ariakit/react";
import { button, buttonSlot } from "@ariakit/ui/styles/button";

export default function Example() {
  return (
    <Checkbox
      defaultChecked
      render={<button type="button" />}
      {...button.jsx({ $lightnessPush: true })}
    >
      <CheckboxCheck {...buttonSlot.jsx()} /> Wrap lines
    </Checkbox>
  );
}
