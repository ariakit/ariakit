import * as Ariakit from "@ariakit/solid";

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

export default function Example() {
  return (
    <>
      <Fixture items={["Alpha", "Alpine", "Apricot"]} label="First composite" />
      <Fixture
        items={["Cherry", "Banana", "Blueberry"]}
        label="Second composite"
      />
    </>
  );
}
