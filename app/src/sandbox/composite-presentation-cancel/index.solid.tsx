import * as Ariakit from "@ariakit/solid";
import { createSignal, Show } from "solid-js";

const actions = [
  "Save",
  "Save as",
  "Open",
  "Open recent",
  "Import",
  "Export",
  "Print",
  "Share",
  "Duplicate",
  "Rename",
];

const lastAction = "Rename";

function slugify(value: string) {
  return value.toLowerCase().replace(/\s+/g, "-");
}

interface HeldMenuProps {
  label: string;
  /**
   * Keeps the popup mounted through an exit transition after it closes, which
   * is the window in which `mounted` alone cannot tell that it is going away.
   */
  animated?: boolean;
  /**
   * Adds a control that unmounts the last action and brings it back. Its id is
   * explicit so the restored item is the same logical item, which is what makes
   * a request that failed to end when it left observable at all.
   */
  removableLastAction?: boolean;
  /**
   * Adds a control that changes the id of the last action while its element
   * stays mounted, in a menu that has to scroll to show that action.
   */
  renamableLastAction?: boolean;
}

/**
 * A menu that stays in its positioning window for as long as the test needs.
 *
 * The `updatePosition` prop is awaited before the popover marks itself
 * positioned, so returning a promise that only settles on demand holds the
 * popup at its pre-placement origin. That's the window in which a presentation
 * request parks, which is the state this fixture exists to reach.
 *
 * Everything is driven from buttons outside the menu on purpose. The
 * presentation that `move` schedules only skips its focus-ownership check when
 * focus starts outside the composite, and that is the arrangement where the
 * popup going away is the only thing left that can abandon it.
 */
function HeldMenu({
  label,
  animated,
  removableLastAction,
  renamableLastAction,
}: HeldMenuProps) {
  // Long enough that the exit transition cannot end while the test is still
  // driving it, so "still mounted while closing" stays a state rather than a
  // race the guard could stop being measured by.
  const menu = Ariakit.createMenuStore({
    animated: animated ? 10_000 : undefined,
  });
  let release: (() => void) | undefined;
  const [lastActionMounted, setLastActionMounted] = createSignal(true);
  const [lastActionRenamed, setLastActionRenamed] = createSignal(false);

  const updatePosition = () =>
    new Promise<void>((resolve) => {
      release = resolve;
    });

  return (
    <>
      <button type="button" tabindex={0} onClick={menu.show}>
        Show {label}
      </button>
      <button
        type="button"
        tabindex={0}
        onClick={() => {
          const item = menu
            .getState()
            .items.find((item) => item.element?.textContent === lastAction);
          if (item) {
            menu.move(item.id);
          }
        }}
      >
        Move to last {label} action
      </button>
      <button type="button" tabindex={0} onClick={menu.hide}>
        Hide {label}
      </button>
      <button
        type="button"
        tabindex={0}
        onClick={() => {
          release?.();
          release = undefined;
        }}
      >
        Finish {label} positioning
      </button>
      {removableLastAction && (
        <button
          type="button"
          tabindex={0}
          onClick={() => setLastActionMounted((mounted) => !mounted)}
        >
          Toggle last {label} action
        </button>
      )}
      {renamableLastAction && (
        <button
          type="button"
          tabindex={0}
          onClick={() => setLastActionRenamed((renamed) => !renamed)}
        >
          Change ID of last {label} action
        </button>
      )}
      {/* hideOnInteractOutside is off so the buttons above can drive the menu
      without closing it. */}
      <Ariakit.Menu
        store={menu}
        aria-label={label}
        updatePosition={updatePosition}
        hideOnInteractOutside={false}
        portal={false}
        style={{
          background: "white",
          border: "1px solid gray",
          ...(renamableLastAction && {
            "max-height": "80px",
            overflow: "auto",
          }),
        }}
      >
        {actions.map((action) => {
          const isLastAction = action === lastAction;
          const removable = removableLastAction && isLastAction;
          const renamed = () => lastActionRenamed() && isLastAction;

          return (
            <Show when={!removable || lastActionMounted()}>
              <Ariakit.MenuItem
                id={
                  removable || renamed()
                    ? `${slugify(label)}-${slugify(action)}`
                    : undefined
                }
                style={{ display: "block" }}
              >
                {action}
              </Ariakit.MenuItem>
            </Show>
          );
        })}
      </Ariakit.Menu>
    </>
  );
}

export default function Example() {
  return (
    <main style={{ display: "grid", gap: "8px", "justify-items": "start" }}>
      {/* Puts the controls below the fold so the page is scrolled while the
      menus open, which is the only way a page jump is observable. */}
      <div style={{ height: "900px" }} />
      <HeldMenu label="Actions" />
      <HeldMenu label="Animated actions" animated />
      <HeldMenu label="Removable actions" removableLastAction />
      <HeldMenu label="Renamable actions" renamableLastAction />
      <div style={{ height: "900px" }} />
    </main>
  );
}
