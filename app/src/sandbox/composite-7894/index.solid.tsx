import * as Ariakit from "@ariakit/solid";

interface ContactsGridProps {
  label: string;
  orientation: Ariakit.CompositeProviderProps["orientation"];
}

const fieldClassName = "rounded border border-gray-400 p-1";

// A shared grid wrapper that forwards orientation, which has no effect on
// two-dimensional composites.
function ContactsGrid({ label, orientation }: ContactsGridProps) {
  return (
    <section class="grid gap-2">
      <h2 class="font-semibold">{label}</h2>
      <Ariakit.CompositeProvider orientation={orientation}>
        <Ariakit.Composite role="grid" aria-label={label} class="grid gap-2">
          {["First", "Second"].map((contact) => (
            <Ariakit.CompositeRow role="row" class="grid grid-cols-2 gap-2">
              <div role="gridcell">
                <label class="grid gap-1">
                  {contact} contact name
                  <Ariakit.CompositeItem<"input">
                    class={fieldClassName}
                    render={(props) => <input {...props} />}
                  />
                </label>
              </div>
              <div role="gridcell">
                <label class="grid gap-1">
                  {contact} contact notes
                  <Ariakit.CompositeItem<"textarea">
                    class={fieldClassName}
                    render={(props) => <textarea {...props} />}
                  />
                </label>
              </div>
            </Ariakit.CompositeRow>
          ))}
        </Ariakit.Composite>
      </Ariakit.CompositeProvider>
    </section>
  );
}

export default function Example() {
  return (
    <main class="grid max-w-xl gap-6 p-4">
      <ContactsGrid label="Vertical contacts" orientation="vertical" />
      <ContactsGrid label="Horizontal contacts" orientation="horizontal" />
      <ContactsGrid label="Both contacts" orientation="both" />
    </main>
  );
}
