import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

export default function Example() {
  const [disabled, setDisabled] = createSignal(true);
  return (
    <Ariakit.RadioProvider>
      <Ariakit.RadioGroup aria-label="Fruits" disabled={disabled()}>
        <label>
          <Ariakit.Radio value="apple" />
          Apple
        </label>
        <label>
          <Ariakit.Radio disabled={false} value="orange" />
          Orange
        </label>
        <label>
          <Ariakit.Radio value="watermelon" />
          Watermelon
        </label>
        <Ariakit.Radio<"div">
          render={(props) => <div {...props} />}
          value="banana"
        >
          Banana
        </Ariakit.Radio>
      </Ariakit.RadioGroup>
      <Ariakit.Button
        {...styles(button)}
        onClick={() => setDisabled(!disabled())}
      >
        {disabled() ? "Enable" : "Disable"} fruit selection
      </Ariakit.Button>
    </Ariakit.RadioProvider>
  );
}
