import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";

export default function Example() {
  const [anchorRect, setAnchorRect] = createSignal({ x: 0, y: 0 });
  const menu = Ariakit.createMenuStore();
  return (
    <div
      class="wrapper"
      onContextMenu={(event) => {
        event.preventDefault();
        setAnchorRect({ x: event.clientX, y: event.clientY });
        menu.show();
      }}
    >
      Right click here
      {/* Context menus are also opened from the keyboard, from a control that
          keeps focus while the menu opens. */}
      <button
        onClick={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          setAnchorRect({ x: rect.left, y: rect.bottom });
          menu.show();
        }}
      >
        Open menu
      </button>
      <Ariakit.Menu store={menu} modal getAnchorRect={anchorRect} class="menu">
        <Ariakit.MenuItem class="menu-item">Back</Ariakit.MenuItem>
        <Ariakit.MenuItem class="menu-item" disabled>
          Forward
        </Ariakit.MenuItem>
        <Ariakit.MenuItem class="menu-item">Reload</Ariakit.MenuItem>
        <Ariakit.MenuSeparator class="separator" />
        <Ariakit.MenuItem class="menu-item">View Page Source</Ariakit.MenuItem>
        <Ariakit.MenuItem class="menu-item">Inspect</Ariakit.MenuItem>
      </Ariakit.Menu>
    </div>
  );
}
