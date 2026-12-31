import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

interface FixtureProps {
  items: string[];
  label: string;
}

function Fixture({ items, label }: FixtureProps) {
  const store = Ariakit.createCompositeStore();

  return (
    <section aria-label={label}>
      <Ariakit.Composite
        aria-label={label}
        render={(props) => <Ariakit.CompositeTypeahead {...props} />}
        store={store}
      >
        {items.map((item) => (
          <Ariakit.CompositeItem>{item}</Ariakit.CompositeItem>
        ))}
      </Ariakit.Composite>
    </section>
  );
}

function Ingredients() {
  const store = Ariakit.createCompositeStore();
  const [enabled, setEnabled] = createSignal(true);
  return (
    <section>
      <Ariakit.Button {...styles(button)} onClick={() => setEnabled(false)}>
        Disable typeahead
      </Ariakit.Button>
      <Ariakit.Composite
        store={store}
        role="toolbar"
        aria-label="Ingredients"
        render={(props) => (
          <Ariakit.CompositeTypeahead
            {...props}
            store={store}
            typeahead={enabled()}
            onKeyDownCapture={(event) => {
              if (event.key === "x") {
                event.preventDefault();
              }
            }}
          />
        )}
      >
        <Ariakit.CompositeItem {...styles(button)}>Apple</Ariakit.CompositeItem>
        <Ariakit.CompositeItem {...styles(button)} disabled>
          Orange
        </Ariakit.CompositeItem>
        <Ariakit.CompositeItem
          {...styles(button)}
          typeaheadText="Ólive"
          onKeyDown={(event) => event.stopPropagation()}
        >
          Green olive
        </Ariakit.CompositeItem>
        <Ariakit.CompositeItem {...styles(button)}>Onion</Ariakit.CompositeItem>
        <input aria-label="Other ingredient" />
      </Ariakit.Composite>
    </section>
  );
}

export default function Example() {
  return (
    <>
      <Fixture items={["Alpha", "Alpine", "Apricot"]} label="First composite" />
      <Fixture
        items={["Cherry", "Banana", "Blueberry"]}
        label="Second composite"
      />
      <Ingredients />
    </>
  );
}
