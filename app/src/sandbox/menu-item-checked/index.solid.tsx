import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { createSignal, omit } from "solid-js";

type MenuItemRadioProbeProps = JSX.IntrinsicElements["div"] & {
  defaultChecked?: boolean;
};
function MenuItemRadioProbe(props: MenuItemRadioProbeProps) {
  return (
    <div
      {...omit(props, "defaultChecked")}
      data-default-checked-prop={
        props.defaultChecked === undefined
          ? undefined
          : String(props.defaultChecked)
      }
    />
  );
}

// Reproduces https://github.com/ariakit/ariakit/issues/6318
export default function Example() {
  const menu = Ariakit.createMenuStore();
  const values = Ariakit.useStoreState(menu, "values");
  const [minimap, setMinimap] = createSignal(true);

  return (
    <>
      <Ariakit.MenuButton store={menu}>View</Ariakit.MenuButton>
      <Ariakit.Menu store={menu}>
        <Ariakit.MenuItemCheckbox name="showSidebar" defaultChecked>
          <Ariakit.MenuItemCheck />
          Show sidebar
        </Ariakit.MenuItemCheckbox>
        <Ariakit.MenuItemCheckbox
          name="minimap"
          checked={minimap()}
          onChange={() => setMinimap((value) => !value)}
        >
          <Ariakit.MenuItemCheck />
          Minimap
        </Ariakit.MenuItemCheckbox>
      </Ariakit.Menu>
      <output aria-label="Menu values">{JSON.stringify(values())}</output>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Preferences</Ariakit.MenuButton>
        <Ariakit.Menu alwaysVisible>
          <Ariakit.MenuItemRadio
            render={(props) => <MenuItemRadioProbe {...props} />}
            name="density"
            value="compact"
            defaultChecked
          >
            Compact
          </Ariakit.MenuItemRadio>
          <Ariakit.MenuItemRadio name="density" value="comfortable">
            Comfortable
          </Ariakit.MenuItemRadio>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </>
  );
}
