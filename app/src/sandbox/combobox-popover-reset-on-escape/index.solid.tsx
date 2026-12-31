import * as Ariakit from "@ariakit/solid";
import { useComboboxPopover } from "@ariakit/solid-components/combobox/combobox-popover";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";

const values = ["Apple", "Banana", "Grape"];

function Select(props: {
  label: string;
  unmount: boolean;
  resetOnEscape?: boolean | (() => boolean);
  hideOnEscape?: Ariakit.ComboboxPopoverProps["hideOnEscape"];
  children?: JSX.Element;
}) {
  return (
    <Ariakit.ComboboxProvider defaultSelectedValue="Apple" selectOnMove>
      <Ariakit.ComboboxSelect aria-label={props.label}>
        <Ariakit.ComboboxSelectedValue />
      </Ariakit.ComboboxSelect>
      <Ariakit.ComboboxPopover
        unmountOnHide={props.unmount}
        resetOnEscape={props.resetOnEscape}
        hideOnEscape={props.hideOnEscape}
      >
        {props.children}
        {values.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

// One keypress reaches the dialog twice, because a composite re-dispatches it
// onto the active item. The counts make the proxy dispatch visible and prove
// that hideOnEscape runs once per keypress, and that the public resetOnEscape
// callback runs once for an accepted close, and not at all when the popover
// stays open.
function Counted({
  controlled,
  vetoClose,
  vetoOnce,
  vetoBeforeMove,
  vetoWithSelection,
}: {
  controlled?: boolean;
  vetoClose?: boolean;
  vetoOnce?: boolean;
  vetoBeforeMove?: boolean;
  vetoWithSelection?: boolean;
}) {
  const [reset, setReset] = createSignal(0);
  const [close, setClose] = createSignal(0);
  const [escape, setEscape] = createSignal(0);
  const [events, setEvents] = createSignal<string[]>([]);
  const hasOneShotVeto = !!(vetoOnce || vetoBeforeMove || vetoWithSelection);
  const [vetoReady, setVetoReady] = createSignal(!hasOneShotVeto);
  const [open, setOpen] = createSignal(false);

  const store = Ariakit.createComboboxStore({
    get open() {
      return controlled ? open() : undefined;
    },
    setOpen: controlled
      ? (nextOpen) => {
          if (nextOpen) {
            setOpen(true);
          }
        }
      : undefined,
    defaultSelectedValue: "Apple",
    selectOnMove: true,
  });

  let vetoPending = hasOneShotVeto;
  const label = vetoWithSelection
    ? "Vetoed with selection"
    : vetoBeforeMove
      ? "Vetoed before move"
      : vetoOnce
        ? "Vetoed once"
        : vetoClose
          ? "Vetoed"
          : "Counted";
  const ariaLabel = controlled ? "Controlled counted" : label;

  return (
    <Ariakit.ComboboxProvider store={store}>
      <Ariakit.ComboboxSelect aria-label={ariaLabel}>
        <Ariakit.ComboboxSelectedValue />
      </Ariakit.ComboboxSelect>
      <div role="status" aria-label={`${ariaLabel} counts`}>
        {`reset:${reset()} close:${close()} events:${events().join(",")}`}
      </div>
      <div role="status" aria-label={`${ariaLabel} hideOnEscape calls`}>
        {escape()}
      </div>
      {hasOneShotVeto && (
        <div role="status" aria-label={`${label} ready`}>
          {vetoReady() ? "ready" : "waiting"}
        </div>
      )}
      <Ariakit.ComboboxPopover
        onClose={(event) => {
          setClose((value) => value + 1);
          setEvents((value) => [...value, "close"]);
          if (vetoClose || vetoPending) {
            if (vetoWithSelection) {
              store.setSelectedValue("Banana");
            }
            event.preventDefault();
            if (vetoPending) {
              setTimeout(() => {
                vetoPending = false;
                setVetoReady(true);
              });
            }
          }
        }}
        resetOnEscape={() => {
          setReset((value) => value + 1);
          setEvents((value) => [...value, "reset"]);
          return true;
        }}
        hideOnEscape={() => {
          setEscape((value) => value + 1);
          return true;
        }}
      >
        <button
          type="button"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
          }}
        >
          Swallows escape
        </button>
        {values.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
        {vetoBeforeMove && (
          <button
            type="button"
            onClick={() => {
              store.setSelectedValue("Banana");
            }}
          >
            Set selection after veto
          </button>
        )}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function DescendantClose() {
  const store = Ariakit.createComboboxStore({
    defaultSelectedValue: "Apple",
    selectOnMove: true,
  });

  return (
    <Ariakit.ComboboxProvider store={store}>
      <Ariakit.ComboboxSelect aria-label="Descendant close">
        <Ariakit.ComboboxSelectedValue />
      </Ariakit.ComboboxSelect>
      <Ariakit.ComboboxPopover>
        {values.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
        <button
          type="button"
          tabindex={0}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            store.hide();
          }}
        >
          Consumes Escape and closes
        </button>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

// https://github.com/ariakit/ariakit/issues/5695
function ControlledOpen() {
  const [open, setOpen] = createSignal(false);

  return (
    <Ariakit.ComboboxProvider
      open={open()}
      setOpen={(nextOpen) => {
        if (nextOpen) {
          setOpen(true);
        }
      }}
      defaultSelectedValue="Apple"
      selectOnMove
    >
      <Ariakit.ComboboxSelect aria-label="Controlled open">
        <Ariakit.ComboboxSelectedValue />
      </Ariakit.ComboboxSelect>
      <Ariakit.ComboboxPopover>
        {values.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function SelectBananaInPopup() {
  const store = Ariakit.useComboboxContext();

  return (
    <button
      type="button"
      onClick={() => {
        store?.setSelectedValue("Banana");
      }}
    >
      Select Banana in popup
    </button>
  );
}

// An arrow key moves through the items before it opens the popover, so the
// popover opens with movement already recorded.
// https://github.com/ariakit/ariakit/issues/7627
function KeyboardOpen() {
  const store = Ariakit.createComboboxStore({
    defaultSelectedValue: "Apple",
    selectOnMove: true,
  });

  return (
    <Ariakit.ComboboxProvider store={store}>
      <Ariakit.ComboboxSelect aria-label="Keyboard open">
        <Ariakit.ComboboxSelectedValue />
      </Ariakit.ComboboxSelect>
      <button
        type="button"
        onClick={() => {
          store.setSelectedValue("Banana");
        }}
      >
        Select Banana while closed
      </button>
      <Ariakit.ComboboxPopover>
        {values.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function RenderCounted() {
  const store = Ariakit.createComboboxStore({
    defaultSelectedValue: "Apple",
    selectOnMove: true,
  });
  const [renderCount, setRenderCount] = createSignal(0, { ownedWrite: true });
  const props = useComboboxPopover({
    store,
    hideOnInteractOutside: false,
  });

  const focusSelect = () => {
    store.getState().selectElement?.focus();
  };

  return (
    <Ariakit.ComboboxProvider store={store}>
      <Ariakit.ComboboxSelect aria-label="Render counted">
        <Ariakit.ComboboxSelectedValue />
      </Ariakit.ComboboxSelect>
      <output aria-label="Render counted popover renders">
        {renderCount()}
      </output>
      <button
        type="button"
        onClick={() => {
          store.setSelectedValue("Banana");
        }}
      >
        Set render counted selection
      </button>
      <button
        type="button"
        onClick={() => {
          store.setState("moves", 0);
          focusSelect();
        }}
      >
        Reset render counted moves
      </button>
      <Ariakit.Role
        {...props}
        render={(props) => {
          setRenderCount((count) => count + 1);
          return <div {...props} />;
        }}
      >
        {values.map((value) => (
          <Ariakit.ComboboxItem value={value} />
        ))}
      </Ariakit.Role>
    </Ariakit.ComboboxProvider>
  );
}

function StoreReplacement() {
  const firstStore = Ariakit.createComboboxStore<string>({
    defaultSelectedValue: "Apple",
    selectOnMove: true,
  });
  const secondStore = Ariakit.createComboboxStore<string>({
    defaultSelectedValue: "Banana",
    selectOnMove: true,
  });
  const [store, setStore] = createSignal(firstStore);

  const props = useComboboxPopover({
    get store() {
      return store();
    },
    hideOnInteractOutside: false,
  });

  return (
    <>
      <Ariakit.ComboboxProvider store={store()}>
        <Ariakit.ComboboxSelect aria-label="Store replacement">
          <Ariakit.ComboboxSelectedValue />
        </Ariakit.ComboboxSelect>
        <Ariakit.Role {...props}>
          {values.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.Role>
      </Ariakit.ComboboxProvider>
      <button
        type="button"
        onClick={() => {
          secondStore.show();
          setStore(secondStore);
        }}
      >
        Replace open store
      </button>
    </>
  );
}

export default function Example() {
  return (
    <>
      <Select label="Mounted" unmount={false} />
      <Select label="Unmounted" unmount />
      <Select label="Callback" unmount={false} resetOnEscape={() => false} />
      {/* Stopping propagation is the dialog's own way for a handler to own the
      escape key, and unlike preventing the default it leaves no trace on the
      event afterwards. */}
      <Select label="Propagation" unmount={false}>
        <button
          type="button"
          tabindex={0}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
          }}
        >
          Stops propagation
        </button>
      </Select>
      {/* Preventing the default inside hideOnEscape doesn't stop the dialog
      from hiding, so the value still has to be restored. */}
      <Select
        label="Prevented"
        unmount={false}
        hideOnEscape={(event) => {
          event.preventDefault();
          return true;
        }}
      />
      <Counted />
      <Counted controlled />
      {/* A prevented close request keeps the popover open, so the previewed
      value should not be restored. */}
      <Counted vetoClose />
      <Counted vetoOnce />
      <Counted vetoBeforeMove />
      <Counted vetoWithSelection />
      <DescendantClose />
      <ControlledOpen />
      <KeyboardOpen />
      {/* A selection made in the popup before the first move there is part of
      the value that Escape restores, however the popup was opened. */}
      <Select label="Selection in popup" unmount={false}>
        <SelectBananaInPopup />
      </Select>
      <Select label="Selection in unmounted popup" unmount>
        <SelectBananaInPopup />
      </Select>
      <RenderCounted />
      <StoreReplacement />
      <button type="button">External focus target</button>
      <Select label="Descendant" unmount={false}>
        {/* The dialog leaves the popover open when a descendant consumes the
        escape key, so the previewed selection has to survive it. */}
        <button
          type="button"
          tabindex={0}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
          }}
        >
          Handles escape
        </button>
      </Select>
    </>
  );
}
