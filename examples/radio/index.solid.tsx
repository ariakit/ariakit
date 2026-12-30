import * as Ariakit from "@ariakit/solid";
import "./style.css";

export default function Example() {
  return (
    <Ariakit.RadioProvider>
      <Ariakit.RadioGroup class="radio-group">
        <Ariakit.RadioGroupLabel class="radio-group-label">
          Favorite fruit
        </Ariakit.RadioGroupLabel>
        <label class="label">
          <Ariakit.Radio class="radio" value="apple" />
          apple
        </label>
        <label class="label">
          <Ariakit.Radio class="radio" value="orange" />
          orange
        </label>
        <label class="label">
          <Ariakit.Radio class="radio" value="watermelon" />
          watermelon
        </label>
      </Ariakit.RadioGroup>
    </Ariakit.RadioProvider>
  );
}
