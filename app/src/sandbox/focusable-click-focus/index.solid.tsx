import { Button, Checkbox, Focusable } from "@ariakit/solid";
import type { ComponentProps } from "@solidjs/web";
import { createSignal } from "solid-js";

function CustomCheckbox(props: ComponentProps<"input">) {
  return <input {...props} type="checkbox" />;
}

export default function Example() {
  const [checked, setChecked] = createSignal(false);
  return (
    <div style={{ display: "flex", "flex-direction": "column", gap: "16px" }}>
      <Button>Button</Button>
      <label>
        <Checkbox
          checked={checked()}
          onChange={() => setChecked((value) => !value)}
        />{" "}
        Checkbox
      </label>
      <label>
        <Focusable<"input">
          render={(props) => <input {...props} />}
          type="radio"
          name="choice"
          value="a"
        />{" "}
        Radio A
      </label>
      <label>
        <Focusable<"input">
          render={(props) => <input {...props} />}
          type="radio"
          name="choice"
          value="b"
        />{" "}
        Radio B
      </label>
      <Button<"input">
        render={(props) => <input {...props} type="submit" value="Submit" />}
      />
      <label>
        <Checkbox
          checked={checked()}
          onChange={() => setChecked((value) => !value)}
          render={CustomCheckbox}
        />{" "}
        Wrapped
      </label>
    </div>
  );
}
