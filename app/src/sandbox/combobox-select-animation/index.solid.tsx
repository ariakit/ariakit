import * as Ariakit from "@ariakit/solid";

const fruits = ["Apple", "Banana", "Grape", "Orange"];

interface AnimatedSelectProps {
  label: string;
  store?: Ariakit.ComboboxStore;
}

function AnimatedSelect({ label, store }: AnimatedSelectProps) {
  return (
    <div>
      <Ariakit.ComboboxSelectLabel store={store}>
        {label}
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={store} />
      <Ariakit.ComboboxPopover
        store={store}
        portal
        sameWidth
        unmountOnHide
        gutter={4}
        class="origin-top opacity-0 transition-[opacity,scale,translate] scale-[0.95] [translate:0_-0.5rem] data-enter:opacity-100 data-enter:scale-[1] data-enter:[translate:0]"
      >
        {fruits.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
      </Ariakit.ComboboxPopover>
    </div>
  );
}

function StoreAnimatedSelect() {
  const store = Ariakit.createComboboxStore({
    defaultSelectedValue: "Apple",
    virtualFocus: true,
  });
  const mounted = Ariakit.useStoreState(store, "mounted");
  return (
    <div>
      <Ariakit.ComboboxSelectLabel store={store}>
        Store favorite fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={store} />
      {mounted() && (
        <Ariakit.ComboboxPopover
          store={store}
          portal
          sameWidth
          gutter={4}
          class="origin-top opacity-0 transition-[opacity,scale,translate] scale-[0.95] [translate:0_-0.5rem] data-enter:opacity-100 data-enter:scale-[1] data-enter:[translate:0]"
        >
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      )}
    </div>
  );
}

export default function Example() {
  return (
    <main style={{ "min-height": "1000px", "padding-top": "120px" }}>
      <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
        <AnimatedSelect label="Favorite fruit" />
      </Ariakit.ComboboxProvider>
      <StoreAnimatedSelect />
    </main>
  );
}
