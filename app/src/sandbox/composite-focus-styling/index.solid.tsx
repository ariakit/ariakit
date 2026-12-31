import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";
import "./style.css";

function Formatting({ virtualFocus = false }) {
  const name = virtualFocus ? "Virtual" : "Native";
  const store = Ariakit.createCompositeStore({ virtualFocus });
  const [revision, setRevision] = createSignal(0);
  const [showBold, setShowBold] = createSignal(true);
  const [enabled, setEnabled] = createSignal(true);
  return (
    <section>
      <h2>{name} focus</h2>
      <p>Use arrow keys or hover. F2 refreshes. Delete removes Bold.</p>
      <Ariakit.Composite
        store={store}
        composite={enabled()}
        focusable={enabled()}
        role="toolbar"
        aria-label={name}
        class="focus-toolbar"
        onKeyDown={(event) => {
          if (event.key === "F2") {
            event.preventDefault();
            setRevision((value) => value + 1);
          }
          if (event.key === "Delete") {
            event.preventDefault();
            setShowBold(false);
          }
          if (event.key === "Escape") {
            event.preventDefault();
            setEnabled(false);
          }
        }}
      >
        {showBold() && (
          <Ariakit.CompositeHover<typeof Ariakit.CompositeItem<"button">>
            store={store}
            id={`${name}-bold`}
            render={(props) => (
              <Ariakit.CompositeItem {...props} store={store} />
            )}
            class="focus-item"
          >
            {name} Bold
          </Ariakit.CompositeHover>
        )}
        <Ariakit.CompositeHover<typeof Ariakit.CompositeItem<"button">>
          store={store}
          id={`${name}-italic`}
          render={(props) => <Ariakit.CompositeItem {...props} store={store} />}
          class="focus-item"
        >
          {name} Italic
        </Ariakit.CompositeHover>
      </Ariakit.Composite>
      <output>
        {name} revision: {revision()}
      </output>
      <Ariakit.Button onClick={() => store.setActiveId(`${name}-bold`)}>
        Remember {name} Bold
      </Ariakit.Button>
    </section>
  );
}

export default function Example() {
  return (
    <main class="focus-demo">
      <h1>Supplemental focus styling</h1>
      <p>Blue means current focus. A dashed border means the active item.</p>
      <Formatting />
      <Formatting virtualFocus />
      <section>
        <h2>Portalled options</h2>
        <Ariakit.ComboboxProvider>
          <Ariakit.ComboboxLabel>Fruit</Ariakit.ComboboxLabel>
          <Ariakit.Combobox />
          <Ariakit.ComboboxPopover portal gutter={4} class="focus-popup">
            <Ariakit.ComboboxItem value="Apple" class="focus-item" />
            <Ariakit.ComboboxItem value="Orange" class="focus-item" />
          </Ariakit.ComboboxPopover>
        </Ariakit.ComboboxProvider>
      </section>
      <Ariakit.Button>Outside</Ariakit.Button>
    </main>
  );
}
