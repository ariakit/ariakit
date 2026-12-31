import * as Ariakit from "@ariakit/solid";
import { ComboboxRenderer } from "@ariakit/solid-components/combobox/combobox-renderer";
import { omit } from "solid-js";

const fruits = ["Apple", "Banana", "Grape", "Orange"];
const statuses = ["Draft", "Published", "Archived"];
const vegetables = [
  "Artichoke",
  "Broccoli",
  "Carrot",
  "Garlic",
  "Leek",
  "Lettuce",
  "Onion",
];

interface SelectProps {
  label: string;
  values: string[];
  defaultSelectedValue: string | string[];
  unmount: boolean;
  virtualFocus?: boolean;
  portal?: boolean;
}

function Select({
  label,
  values,
  defaultSelectedValue,
  unmount,
  virtualFocus,
  portal,
}: SelectProps) {
  return (
    <Ariakit.ComboboxProvider<string | string[]>
      defaultSelectedValue={defaultSelectedValue}
      virtualFocus={virtualFocus}
    >
      <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover unmountOnHide={unmount} portal={portal}>
        {values.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

interface FocusOwnerSelectProps {
  label: string;
  virtualFocus?: boolean;
}

function FocusOwnerSelect({ label, virtualFocus }: FocusOwnerSelectProps) {
  return (
    <Ariakit.ComboboxProvider
      defaultSelectedValue="Draft"
      virtualFocus={virtualFocus}
    >
      <Ariakit.ComboboxSelect aria-label={label} />
      <Ariakit.ComboboxPopover
        aria-label={`${label} options`}
        autoFocusOnShow={false}
      >
        <Ariakit.ComboboxInput aria-label={`${label} filter`} />
        {statuses.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

interface DismissibleSelectProps {
  label: string;
  defaultSelectedValue: string | string[];
  virtualFocus?: boolean;
}

// Renders a heading and a dismiss button before a nested list of items, so the
// dismiss button is the popup's first tabbable element, and nothing is selected
// to take the popup's initial focus instead.
function DismissibleSelect({
  label,
  defaultSelectedValue,
  virtualFocus,
}: DismissibleSelectProps) {
  return (
    <Ariakit.ComboboxProvider<string | string[]>
      defaultSelectedValue={defaultSelectedValue}
      virtualFocus={virtualFocus}
    >
      <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover>
        <Ariakit.ComboboxHeading>{`${label} options`}</Ariakit.ComboboxHeading>
        <Ariakit.ComboboxDismiss>
          {`Dismiss ${label.toLowerCase()} options`}
        </Ariakit.ComboboxDismiss>
        <Ariakit.ComboboxList>
          {statuses.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

interface PositioningSelectProps {
  label: string;
  /** An array makes the select multi-selectable. */
  defaultSelectedValue?: string | string[];
  virtualFocus?: boolean;
  /** Renders a button with this text and `autoFocus` before the items. */
  autoFocusButton?: string;
  /**
   * Passes the store to the select directly, while the popup still reads it
   * from the provider, which wraps it in a store of its own.
   */
  selectStoreProp?: boolean;
  /** Mounts the popup only once it opens. */
  unmountOnHide?: boolean;
  /** Renders a heading and a dismiss button before a nested list of items. */
  dismissible?: boolean;
}

// Holds the popup at its unplaced origin until the button releases the
// positioning, so the user can move through the items before the popup takes
// focus.
function PositioningSelect({
  label,
  defaultSelectedValue = "Artichoke",
  virtualFocus,
  autoFocusButton,
  selectStoreProp,
  unmountOnHide,
  dismissible,
}: PositioningSelectProps) {
  let releaseRef: (() => void) | null = null;
  const combobox = Ariakit.createComboboxStore({
    defaultSelectedValue,
    virtualFocus,
  });
  const name = label.toLowerCase();
  const renderItems = () =>
    vegetables.map((value) => <Ariakit.ComboboxItem value={value} />);

  return (
    <Ariakit.ComboboxProvider<string | string[]> store={combobox}>
      <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={selectStoreProp ? combobox : undefined} />
      <Ariakit.ComboboxPopover
        unmountOnHide={unmountOnHide}
        // The buttons that control the positioning are outside the popup.
        hideOnInteractOutside={false}
        updatePosition={({ updatePosition }) =>
          new Promise<void>((resolve) => {
            releaseRef = () => {
              void updatePosition().then(resolve);
            };
          })
        }
      >
        {dismissible && (
          <>
            <Ariakit.ComboboxHeading>{`${label} options`}</Ariakit.ComboboxHeading>
            <Ariakit.ComboboxDismiss>
              {`Dismiss ${name} options`}
            </Ariakit.ComboboxDismiss>
          </>
        )}
        {autoFocusButton && (
          <Ariakit.Button autoFocus>{autoFocusButton}</Ariakit.Button>
        )}
        {dismissible ? (
          <Ariakit.ComboboxList>{renderItems()}</Ariakit.ComboboxList>
        ) : (
          renderItems()
        )}
      </Ariakit.ComboboxPopover>
      {/* Both buttons refuse focus so the widget keeps it, as it would when
      positioning happens on its own. */}
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => releaseRef?.()}
      >
        {`Finish ${name} positioning`}
      </button>
      {/* Starts another positioning pass while the popup is open, as a moved
      anchor would. */}
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={combobox.render}
      >
        {`Reposition ${name} popup`}
      </button>
    </Ariakit.ComboboxProvider>
  );
}

const countries = [
  "Argentina",
  "Australia",
  "Austria",
  "Belgium",
  "Brazil",
  "Bulgaria",
  "Cambodia",
  "Cameroon",
  "Canada",
  "Chile",
  "China",
  "Colombia",
  "Denmark",
  "Ecuador",
  "Egypt",
  "Estonia",
  "Finland",
  "France",
  "Germany",
  "Ghana",
  "Greece",
  "Hungary",
  "Iceland",
  "India",
  "Ireland",
  "Italy",
  "Jamaica",
  "Japan",
  "Kenya",
  "Latvia",
  "Mexico",
  "Morocco",
  "Nepal",
  "Norway",
  "Peru",
  "Poland",
  "Portugal",
  "Romania",
  "Spain",
  "Sweden",
  "Thailand",
  "Turkey",
  "Uganda",
  "Ukraine",
  "Uruguay",
  "Vietnam",
  "Yemen",
  "Zambia",
].map((value) => ({ id: `country-${value.toLowerCase()}`, value }));

// Like PositioningSelect, but with a long virtualized list, so the item the
// user moves to while the popup is positioning is scrolled out of view.
function VirtualPositioningSelect() {
  let releaseRef: (() => void) | null = null;
  const combobox = Ariakit.createComboboxStore({
    defaultItems: countries,
    defaultSelectedValue: "Argentina",
  });

  return (
    <Ariakit.ComboboxProvider<string | string[]> store={combobox}>
      <Ariakit.ComboboxSelectLabel>Virtual country</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover
        hideOnInteractOutside={false}
        // Virtualized items are absolutely positioned, so they don't give the
        // popup any width of their own.
        style={{ width: "200px", "max-height": "200px", overflow: "auto" }}
        updatePosition={({ updatePosition }) =>
          new Promise<void>((resolve) => {
            releaseRef = () => {
              void updatePosition().then(resolve);
            };
          })
        }
      >
        <ComboboxRenderer items={countries} itemSize={32} overscan={1}>
          {(item) => (
            <Ariakit.ComboboxItem {...omit(item, "value")} value={item.value} />
          )}
        </ComboboxRenderer>
      </Ariakit.ComboboxPopover>
      <button
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => releaseRef?.()}
      >
        Finish virtual country positioning
      </button>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <>
      <Select
        label="Mounted fruit"
        values={fruits}
        defaultSelectedValue="Orange"
        unmount={false}
      />
      <Select
        label="Unmounted fruit"
        values={fruits}
        defaultSelectedValue="Orange"
        unmount
      />
      {/* Mirrors the multi-selectable Status select in the select-next-router
      example: nothing is selected initially, so there's no active item to fall
      back to when the arrow keys start moving through the open popup. */}
      <Select
        label="Status"
        values={statuses}
        defaultSelectedValue={[]}
        unmount={false}
      />
      <Select
        label="Real-focus multiple status"
        values={statuses}
        defaultSelectedValue={[]}
        unmount={false}
        virtualFocus={false}
      />
      <Select
        label="Portal status"
        values={statuses}
        defaultSelectedValue=""
        unmount={false}
        portal
      />
      <FocusOwnerSelect label="No-autofocus status" />
      <FocusOwnerSelect label="Real-focus status" virtualFocus={false} />
      <DismissibleSelect label="Dismissible status" defaultSelectedValue="" />
      <DismissibleSelect
        label="Multiple dismissible status"
        defaultSelectedValue={[]}
      />
      <DismissibleSelect
        label="Real-focus dismissible status"
        defaultSelectedValue=""
        virtualFocus={false}
      />
      <PositioningSelect label="Vegetable" />
      <PositioningSelect label="Real-focus vegetable" virtualFocus={false} />
      <PositioningSelect
        label="Managed vegetable"
        autoFocusButton="Manage vegetables"
      />
      <PositioningSelect
        label="Empty managed vegetable"
        defaultSelectedValue=""
        autoFocusButton="Manage empty vegetables"
      />
      <PositioningSelect label="Store-prop vegetable" selectStoreProp />
      <PositioningSelect label="Unmounted vegetable" unmountOnHide />
      <PositioningSelect label="Dismissible vegetable" dismissible />
      <PositioningSelect
        label="Real-focus dismissible vegetable"
        virtualFocus={false}
        dismissible
      />
      <PositioningSelect
        label="Multiple dismissible vegetable"
        defaultSelectedValue={["Artichoke"]}
        dismissible
      />
      <VirtualPositioningSelect />
    </>
  );
}
