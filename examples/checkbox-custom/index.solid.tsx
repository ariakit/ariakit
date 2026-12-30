import { Checkbox, VisuallyHidden } from "@ariakit/solid";
import { createSignal } from "solid-js";
import "./style.css";

export default function Example() {
  const [checked, setChecked] = createSignal(true);
  const [focusVisible, setFocusVisible] = createSignal(false);
  return (
    <label
      class="checkbox"
      data-checked={String(checked())}
      data-focus-visible={focusVisible() || undefined}
    >
      <VisuallyHidden>
        <Checkbox
          checked={checked()}
          clickOnEnter
          onFocusVisible={() => setFocusVisible(true)}
          onBlur={() => setFocusVisible(false)}
          onChange={(event) => setChecked(event.currentTarget.checked)}
        />
      </VisuallyHidden>
      <div class="check" data-checked={String(checked())}>
        <svg
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          viewBox="0 0 16 16"
          height="1em"
          width="1em"
        >
          <polyline points="4,8 7,12 12,4" />
        </svg>
      </div>
      Ariakit
    </label>
  );
}
