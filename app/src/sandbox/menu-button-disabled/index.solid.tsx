import * as Ariakit from "@ariakit/solid";
import { useMenuButton } from "@ariakit/solid-components/menu/menu-button";

// The public hook, unlike the component, keeps an own undefined value in the
// props it spreads, so it must still resolve the false default rather than fall
// through to the trigger's true default.
function HookMenuButton() {
  const store = Ariakit.createMenuStore({ timeout: 0 });
  const props = useMenuButton<"button">({
    store,
    showOnHover: true,
    disabled: true,
    accessibleWhenDisabled: true,
    unstable_showOnHoverWhenDisabled: undefined,
  });

  return (
    <>
      <Ariakit.Role.button {...props}>Hover hook undefined</Ariakit.Role.button>
      <Ariakit.Menu store={store}>
        <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
        <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
      </Ariakit.Menu>
    </>
  );
}

export default function Example() {
  return (
    <div style={{ display: "grid", gap: "16px", "justify-items": "start" }}>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton
          accessibleWhenDisabled
          disabled
          render={(props) => (
            <Ariakit.Button {...props} disabled={!!props.disabled} />
          )}
        >
          MenuButton props
        </Ariakit.MenuButton>
        <Ariakit.Menu>
          <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
          <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>

      <Ariakit.MenuProvider>
        <Ariakit.MenuButton
          render={(props) => (
            <Ariakit.Button {...props} accessibleWhenDisabled disabled />
          )}
        >
          Render props
        </Ariakit.MenuButton>
        <Ariakit.Menu>
          <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
          <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>

      {/* Opening a menu is an activation, so hovering must not open these
      either, in either composition order. */}
      <Ariakit.MenuProvider timeout={0}>
        <Ariakit.MenuButton
          showOnHover
          accessibleWhenDisabled
          disabled
          render={(props) => (
            <Ariakit.Button {...props} disabled={!!props.disabled} />
          )}
        >
          Hover MenuButton props
        </Ariakit.MenuButton>
        <Ariakit.Menu>
          <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
          <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>

      <Ariakit.MenuProvider timeout={0}>
        <Ariakit.MenuButton
          showOnHover
          render={(props) => (
            <Ariakit.Button {...props} accessibleWhenDisabled disabled />
          )}
        >
          Hover render props
        </Ariakit.MenuButton>
        <Ariakit.Menu>
          <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
          <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>

      {/* This consumer opts back in, so hovering opens the menu even though the
      button stays disabled. */}
      <Ariakit.MenuProvider timeout={0}>
        <Ariakit.MenuButton
          showOnHover
          unstable_showOnHoverWhenDisabled
          accessibleWhenDisabled
          disabled
          render={(props) => (
            <Ariakit.Button {...props} disabled={!!props.disabled} />
          )}
        >
          Hover opted in
        </Ariakit.MenuButton>
        <Ariakit.Menu>
          <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
          <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>

      {/* Opting in must not reach a truly disabled button, whose menu would
      then be reachable by pointer users alone. The button restores pointer
      events and renders a div so that native disabled handling does not
      prevent the event from reaching the button. */}
      <Ariakit.MenuProvider timeout={0}>
        <Ariakit.MenuButton<"div">
          showOnHover
          unstable_showOnHoverWhenDisabled
          disabled
          style={{ "pointer-events": "auto" }}
          render={(props) => (
            <Ariakit.Button<"div">
              {...props}
              render={(attrs) => <div {...attrs} />}
            />
          )}
        >
          Hover opted in truly disabled
        </Ariakit.MenuButton>
        <Ariakit.Menu>
          <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
          <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>

      <HookMenuButton />

      {/* Enabled control with the same setup, so the assertions above fail if
      hovering ever stops opening a menu at all. */}
      <Ariakit.MenuProvider timeout={0}>
        <Ariakit.MenuButton
          showOnHover
          render={(props) => (
            <Ariakit.Button {...props} disabled={!!props.disabled} />
          )}
        >
          Hover enabled
        </Ariakit.MenuButton>
        <Ariakit.Menu>
          <Ariakit.MenuItem>Item 1</Ariakit.MenuItem>
          <Ariakit.MenuItem>Item 2</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </div>
  );
}
