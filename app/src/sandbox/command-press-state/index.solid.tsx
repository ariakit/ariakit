import { Command } from "@ariakit/solid/command";
import { createSignal } from "solid-js";
import "./style.css";

export default function Example() {
  // Becomes disabled on the Space keydown to reproduce the case where the
  // element turns disabled between keydown and keyup.
  const [disabled, setDisabled] = createSignal(false);
  const [cardClicks, setCardClicks] = createSignal(0);
  const [pins, setPins] = createSignal(0);
  return (
    <div>
      <Command<"div"> class="button" render={(props) => <div {...props} />}>
        Meta release
      </Command>
      <Command<"div">
        class="button"
        render={(props) => <div {...props} />}
        disabled={disabled()}
        onKeyDown={(event) => {
          if (event.key === " ") {
            setDisabled(true);
          }
        }}
      >
        Disable on press
      </Command>
      <Command<"div"> class="button" render={(props) => <div {...props} />}>
        Save
      </Command>
      <Command<"div">
        class="button"
        render={(props) => <div {...props} />}
        onClick={() => setCardClicks((count) => count + 1)}
      >
        Open article{" "}
        <button
          onClick={(event) => {
            // The nested action shouldn't trigger the card click.
            event.stopPropagation();
            setPins((count) => count + 1);
          }}
        >
          Pin
        </button>
      </Command>
      <Command<"div">
        class="button"
        render={(props) => <div {...props} />}
        onKeyUp={(event) => {
          // Suppresses the click on release, a way to opt out of the default
          // keyup behavior. It must not leave the element stuck looking
          // pressed.
          event.preventDefault();
        }}
      >
        Bookmark
      </Command>
      <p>Outside text</p>
      <output>
        card clicks: {cardClicks()}, pins: {pins()}
      </output>
    </div>
  );
}
