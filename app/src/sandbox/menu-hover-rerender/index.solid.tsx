import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

function SingleMenu(props: { pointer: () => string }) {
  const buttonRef = { current: null as HTMLButtonElement | null };

  return (
    <Ariakit.MenuProvider showTimeout={0} hideTimeout={300}>
      <Ariakit.MenuButton
        showOnHover
        // An inline ref callback has a new identity on every render, so each
        // pointer move detaches and re-attaches the menu button.
        {...{
          get ref() {
            props.pointer();
            return (element: HTMLButtonElement | null) => {
              buttonRef.current = element;
            };
          },
        }}
      >
        Actions
      </Ariakit.MenuButton>
      <Ariakit.Menu hideOnHoverOutside>
        <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
        <Ariakit.MenuItem>Share</Ariakit.MenuItem>
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

// Both menu buttons share one menu, and each pointer move re-attaches both
// inline refs while the menu is open.
function SharedMenu(props: { pointer: () => string }) {
  const buttonRefs = [] as Array<HTMLButtonElement | null>;
  const menu = Ariakit.createMenuStore({ showTimeout: 0, hideTimeout: 300 });

  return (
    <div style={{ display: "flex", gap: "8px" }}>
      {["Format", "Arrange"].map((label, index) => (
        <Ariakit.MenuButton
          store={menu}
          showOnHover
          {...{
            get ref() {
              props.pointer();
              return (element: HTMLButtonElement | null) => {
                buttonRefs[index] = element;
              };
            },
          }}
        >
          {label}
        </Ariakit.MenuButton>
      ))}
      <Ariakit.Menu store={menu} hideOnHoverOutside>
        <Ariakit.MenuItem>Align</Ariakit.MenuItem>
        <Ariakit.MenuItem>Group</Ariakit.MenuItem>
      </Ariakit.Menu>
    </div>
  );
}

export default function Example() {
  const [pointer, setPointer] = createSignal("none");

  return (
    <div
      style={{
        display: "flex",
        gap: "160px",
        "align-items": "start",
        padding: "16px",
      }}
      onMouseMove={(event) => setPointer(`${event.clientX}, ${event.clientY}`)}
    >
      <SingleMenu pointer={pointer} />
      <SharedMenu pointer={pointer} />
      <p>Pointer: {pointer()}</p>
    </div>
  );
}
