import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

function FocusTrapRegion() {
  const [enabled, setEnabled] = createSignal(false);

  return (
    <section>
      <div tabindex={0}>Before region</div>
      <Ariakit.FocusTrapRegion enabled={enabled()}>
        <label>
          <input
            checked={enabled()}
            onChange={(event) => setEnabled(event.currentTarget.checked)}
            type="checkbox"
          />
          Trap region
        </label>
        <button>Region first</button>
        <button>Region second</button>
        <button disabled>Region disabled</button>
        <label>
          Region input
          <input />
        </label>
        <label>
          Region disabled input
          <input disabled />
        </label>
      </Ariakit.FocusTrapRegion>
      <div tabindex={0}>After region</div>
    </section>
  );
}

function StandaloneFocusTrap() {
  const [enabled, setEnabled] = createSignal(true);
  let firstRef: HTMLInputElement | undefined;
  let lastRef: HTMLButtonElement | undefined;

  const onTrapFocus = (event: FocusEvent) => {
    if (event.relatedTarget === firstRef) {
      lastRef?.focus();
      return;
    }
    firstRef?.focus();
  };

  return (
    <section>
      <div tabindex={0}>Before standalone</div>
      {enabled() && <Ariakit.FocusTrap onFocus={onTrapFocus} />}
      <label>
        <input
          checked={enabled()}
          onChange={(event) => setEnabled(event.currentTarget.checked)}
          ref={(node) => {
            firstRef = node;
          }}
          type="checkbox"
        />
        Trap standalone
      </label>
      <button
        ref={(node) => {
          lastRef = node;
        }}
      >
        Standalone button
      </button>
      {enabled() && <Ariakit.FocusTrap onFocus={onTrapFocus} />}
      <div tabindex={0}>After standalone</div>
    </section>
  );
}

export default function Example() {
  return (
    <>
      <FocusTrapRegion />
      <StandaloneFocusTrap />
    </>
  );
}
