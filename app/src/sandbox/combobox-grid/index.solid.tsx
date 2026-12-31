import * as Ariakit from "@ariakit/solid";
import { useComboboxGroup } from "@ariakit/solid-components/combobox/combobox-group";
import { useComboboxRow } from "@ariakit/solid-components/combobox/combobox-row";

interface HookGridProps {
  label: string;
  popupLabel: string;
}

function HookGrid({ label, popupLabel }: HookGridProps) {
  const store = Ariakit.createComboboxStore();
  const groupProps = useComboboxGroup({ store });
  const rowProps = useComboboxRow({ store });

  return (
    <>
      <Ariakit.ComboboxLabel store={store} class="label">
        {label}
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox store={store} class="combobox" />
      <Ariakit.ComboboxPopover
        store={store}
        role="grid"
        aria-label={popupLabel}
        gutter={4}
        class="popover"
      >
        <Ariakit.Role {...groupProps}>
          <Ariakit.Role {...rowProps}>
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="South West"
            />
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="South East"
            />
          </Ariakit.Role>
        </Ariakit.Role>
      </Ariakit.ComboboxPopover>
    </>
  );
}

function NestedHookGrid() {
  return (
    <Ariakit.ComboboxProvider defaultOpen>
      <Ariakit.Combobox aria-label="Outer command" />
      <Ariakit.ComboboxPopover role="dialog" aria-label="Outer commands">
        <HookGrid
          label="Nested hook direction"
          popupLabel="Nested hook directions"
        />
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <>
      <Ariakit.ComboboxProvider focusWrap={false} focusLoop={false}>
        <Ariakit.ComboboxLabel class="label">Direction</Ariakit.ComboboxLabel>
        <Ariakit.Combobox class="combobox" placeholder="e.g., Top, Center" />
        <Ariakit.ComboboxPopover role="grid" gutter={4} class="popover">
          <Ariakit.ComboboxRow class="combobox-row">
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Top Left"
            />
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Top Center"
            />
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Top Right"
            />
          </Ariakit.ComboboxRow>
          <Ariakit.ComboboxRow class="combobox-row">
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Center Left"
            />
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Center"
            />
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Center Right"
            />
          </Ariakit.ComboboxRow>
          <Ariakit.ComboboxRow class="combobox-row">
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Bottom Left"
            />
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Bottom Center"
            />
            <Ariakit.ComboboxItem
              role="gridcell"
              class="combobox-item"
              value="Bottom Right"
            />
          </Ariakit.ComboboxRow>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>

      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel class="label">
          Grouped direction
        </Ariakit.ComboboxLabel>
        <Ariakit.Combobox class="combobox" />
        <Ariakit.ComboboxPopover gutter={4} class="popover">
          <div role="status">2 results</div>
          <Ariakit.ComboboxList role="grid" aria-label="Grouped directions">
            <Ariakit.ComboboxGroup>
              <Ariakit.ComboboxGroupLabel>North</Ariakit.ComboboxGroupLabel>
              <Ariakit.ComboboxRow class="combobox-row">
                <Ariakit.ComboboxItem
                  role="gridcell"
                  class="combobox-item"
                  value="North West"
                />
                <Ariakit.ComboboxItem
                  role="gridcell"
                  class="combobox-item"
                  value="North East"
                />
              </Ariakit.ComboboxRow>
            </Ariakit.ComboboxGroup>
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>

      <HookGrid label="Hook direction" popupLabel="Hook directions" />
      <NestedHookGrid />
    </>
  );
}
