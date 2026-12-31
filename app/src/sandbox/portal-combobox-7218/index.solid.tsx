import * as Ariakit from "@ariakit/solid";
const items = Array.from({ length: 30 }, (_, index) => `Item ${index + 1}`);
const formName = "preferences";

export default function Example() {
  let form: HTMLFormElement | undefined;
  let host: HTMLDivElement | undefined;

  // Reproduce the named document property only during native browser work.
  const setLegacyFormName = () => {
    if (form) {
      form.name = "defaultView";
    }
  };

  const restoreFormName = () => {
    if (form) {
      form.name = formName;
    }
  };

  const enterFullscreen = () => {
    if (!host) return;
    setLegacyFormName();
    host.ownerDocument.addEventListener("fullscreenchange", restoreFormName, {
      once: true,
    });
    void host.requestFullscreen().catch(restoreFormName);
  };

  return (
    <main>
      <h1>Preferences</h1>
      <form
        ref={(node) => {
          form = node;
        }}
        name={formName}
      >
        <label>
          Theme
          <input name="theme" value="System" />
        </label>
      </form>
      <section aria-label="Fullscreen portal">
        <div
          ref={(node) => {
            host = node;
          }}
          style={{ background: "white", color: "black", "min-height": "200px" }}
        >
          <button type="button" onClick={enterFullscreen}>
            Enter portal fullscreen
          </button>
          <Ariakit.Portal>Fullscreen portal content</Ariakit.Portal>
        </div>
      </section>{" "}
      <section aria-label="Combobox scroll">
        <Ariakit.ComboboxProvider defaultSelectedValue="Item 24">
          <Ariakit.ComboboxSelectLabel>
            Favorite item
          </Ariakit.ComboboxSelectLabel>
          <Ariakit.ComboboxSelect />
          <Ariakit.ComboboxPopover
            aria-label="Favorite item options"
            ref={(element) =>
              element.addEventListener("pointerdown", setLegacyFormName, true)
            }
            onFocusIn={restoreFormName}
            onPointerUp={restoreFormName}
            style={{ "max-height": "120px", overflow: "auto" }}
          >
            {items.map((item) => (
              <Ariakit.ComboboxItem
                value={item}
                style={{ display: "block", padding: "4px 8px" }}
              />
            ))}
          </Ariakit.ComboboxPopover>
        </Ariakit.ComboboxProvider>
      </section>
    </main>
  );
}
