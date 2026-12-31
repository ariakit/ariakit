import * as Ariakit from "@ariakit/solid";
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";

function CaseLayout(props: { children: JSX.Element }) {
  return (
    <div
      style={{
        display: "grid",
        gap: "200px",
        "justify-items": "start",
        padding: "64px",
      }}
    >
      {props.children}
    </div>
  );
}

interface PopoverCaseProps {
  anchorFirst?: boolean;
  label: string;
}

function PopoverCase({ anchorFirst, label }: PopoverCaseProps) {
  const [anchorMounted, setAnchorMounted] = createSignal(true);
  const [disclosureMounted, setDisclosureMounted] = createSignal(true);
  const store = Ariakit.createPopoverStore({ placement: "right" });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");
  const disclosureElement = Ariakit.useStoreState(store, "disclosureElement");

  const disclosure = () =>
    disclosureMounted() ? (
      <Ariakit.PopoverDisclosure store={store} data-disclosure="button">
        Open {label}
      </Ariakit.PopoverDisclosure>
    ) : null;

  const anchor = () =>
    anchorMounted() ? (
      <Ariakit.PopoverAnchor store={store} data-anchor="explicit">
        {label} anchor
      </Ariakit.PopoverAnchor>
    ) : null;

  return (
    <CaseLayout>
      {anchorFirst ? anchor() : disclosure()}
      {anchorFirst ? disclosure() : anchor()}
      <Ariakit.Popover
        store={store}
        aria-label={`${label} details`}
        flip={false}
        slide={false}
        gutter={16}
      >
        Popover content
        <Ariakit.Button onClick={() => setAnchorMounted(false)}>
          Remove {label} anchor
        </Ariakit.Button>
        <Ariakit.Button onClick={() => setDisclosureMounted(false)}>
          Remove {label} disclosure
        </Ariakit.Button>
      </Ariakit.Popover>
      <output aria-label={`${label} current anchor`}>
        {anchorElement()?.dataset.anchor ||
          anchorElement()?.dataset.disclosure ||
          "none"}
      </output>
      <output aria-label={`${label} current disclosure`}>
        {disclosureElement()?.dataset.disclosure || "none"}
      </output>
    </CaseLayout>
  );
}

function ChangingDisclosureRefCase() {
  const [mounted, setMounted] = createSignal(false);
  const [changingRef, setChangingRef] = createSignal(false);
  const store = Ariakit.createPopoverStore({ placement: "right" });
  const disclosureElement = Ariakit.useStoreState(store, "disclosureElement");

  return (
    <Show
      when={mounted()}
      fallback={
        <CaseLayout>
          <Ariakit.Button onClick={() => setMounted(true)}>
            Mount changing disclosure ref
          </Ariakit.Button>
        </CaseLayout>
      }
    >
      <CaseLayout>
        <Ariakit.PopoverDisclosure
          store={store}
          {...{
            get ref() {
              return changingRef() ? () => {} : undefined;
            },
          }}
          data-disclosure="button"
        >
          Open changing ref
        </Ariakit.PopoverDisclosure>
        <Ariakit.Button onClick={() => setChangingRef(true)}>
          Change disclosure ref
        </Ariakit.Button>
        <Ariakit.Popover
          store={store}
          aria-label="Changing ref details"
          flip={false}
          slide={false}
          gutter={16}
        >
          Popover content
        </Ariakit.Popover>
        <output aria-label="Changing ref current disclosure">
          {disclosureElement()?.dataset.disclosure || "none"}
        </output>
      </CaseLayout>
    </Show>
  );
}

function HovercardCase() {
  const store = Ariakit.createHovercardStore({
    placement: "right",
    timeout: 0,
  });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");

  return (
    <CaseLayout>
      <Ariakit.HovercardProvider store={store}>
        <Ariakit.HovercardAnchor data-anchor="explicit">
          Hovercard anchor
        </Ariakit.HovercardAnchor>
        <Ariakit.HovercardDisclosure
          aria-label="Open Hovercard"
          data-disclosure="button"
        />
        <Ariakit.Hovercard
          aria-label="Hovercard details"
          flip={false}
          slide={false}
          gutter={16}
        >
          Hovercard content
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
      <output aria-label="Hovercard current anchor">
        {anchorElement()?.dataset.anchor ||
          anchorElement()?.dataset.disclosure ||
          "none"}
      </output>
    </CaseLayout>
  );
}

function MenuCase() {
  const store = Ariakit.createMenuStore({ placement: "right" });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");
  const disclosureElement = Ariakit.useStoreState(store, "disclosureElement");

  return (
    <CaseLayout>
      <Ariakit.MenuProvider store={store}>
        <Ariakit.MenuButton data-disclosure="button">
          Open Menu
        </Ariakit.MenuButton>
        <Ariakit.MenuAnchor data-anchor="explicit">
          Menu anchor
        </Ariakit.MenuAnchor>
        <Ariakit.Menu
          aria-label="Menu items"
          flip={false}
          slide={false}
          gutter={16}
        >
          <Ariakit.MenuItem>Menu item</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <output aria-label="Menu current anchor">
        {anchorElement()?.dataset.anchor || "none"}
      </output>
      <output aria-label="Menu current disclosure">
        {disclosureElement()?.dataset.disclosure || "none"}
      </output>
    </CaseLayout>
  );
}

function HoverMenuCase() {
  const store = Ariakit.createMenuStore({ placement: "right", timeout: 0 });

  return (
    <CaseLayout>
      <Ariakit.MenuProvider store={store}>
        <Ariakit.MenuButton showOnHover>Open Hover Menu</Ariakit.MenuButton>
        <Ariakit.MenuAnchor>Hover Menu anchor</Ariakit.MenuAnchor>
        <Ariakit.Menu aria-label="Hover Menu items" hideOnHoverOutside>
          <Ariakit.MenuItem>Hover menu item</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </CaseLayout>
  );
}

function SelectCase() {
  const store = Ariakit.createSelectStore({
    defaultValue: "Apple",
    placement: "right",
  });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");

  return (
    <CaseLayout>
      <Ariakit.SelectProvider store={store}>
        <Ariakit.SelectAnchor data-anchor="explicit">
          Select anchor
        </Ariakit.SelectAnchor>
        <Ariakit.Select aria-label="Open Select" />
        <Ariakit.SelectPopover
          aria-label="Select items"
          flip={false}
          slide={false}
          gutter={16}
        >
          <Ariakit.SelectItem value="Apple" />
          <Ariakit.SelectItem value="Orange" />
        </Ariakit.SelectPopover>
      </Ariakit.SelectProvider>
      <output aria-label="Select current anchor">
        {anchorElement()?.dataset.anchor || "none"}
      </output>
    </CaseLayout>
  );
}

type ComboboxCaseType = "explicit" | "input" | "disclosure";

function ComboboxCase({ type }: { type: ComboboxCaseType }) {
  const [inputMounted, setInputMounted] = createSignal(true);
  const label = `${type[0]?.toUpperCase()}${type.slice(1)}`;
  const store = Ariakit.createComboboxStore({ placement: "right" });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");
  const disclosureElement = Ariakit.useStoreState(store, "disclosureElement");

  return (
    <CaseLayout>
      <Ariakit.ComboboxProvider<string | readonly string[]> store={store}>
        {type === "explicit" && (
          <Ariakit.ComboboxAnchor data-anchor="explicit">
            {label} Combobox anchor
          </Ariakit.ComboboxAnchor>
        )}
        {type !== "disclosure" && inputMounted() && (
          <Ariakit.Combobox
            aria-label={`${label} Combobox input`}
            data-anchor="input"
          />
        )}
        <Ariakit.ComboboxDisclosure
          aria-label={`Open ${label} Combobox`}
          data-disclosure="button"
        />
        <Ariakit.ComboboxPopover
          aria-label={`${label} Combobox items`}
          flip={false}
          slide={false}
          gutter={16}
        >
          <Ariakit.ComboboxItem value="Apple" />
          {type === "input" && (
            <Ariakit.Button onClick={() => setInputMounted(false)}>
              Remove Input Combobox input
            </Ariakit.Button>
          )}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <output aria-label={`${label} Combobox current anchor`}>
        {anchorElement()?.dataset.anchor ||
          anchorElement()?.dataset.disclosure ||
          "none"}
      </output>
      <output aria-label={`${label} Combobox current disclosure`}>
        {disclosureElement()?.dataset.disclosure ||
          disclosureElement()?.dataset.anchor ||
          "none"}
      </output>
    </CaseLayout>
  );
}

function NonCompositeComboboxCase({ explicit }: { explicit?: boolean }) {
  const label = explicit ? "Non-composite explicit" : "Non-composite input";
  const store = Ariakit.createComboboxStore({
    defaultOpen: true,
    placement: "right",
  });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");

  return (
    <CaseLayout>
      <Ariakit.ComboboxProvider<string | readonly string[]> store={store}>
        {explicit && (
          <Ariakit.ComboboxAnchor data-anchor="explicit">
            {label} anchor
          </Ariakit.ComboboxAnchor>
        )}
        <Ariakit.Combobox
          composite={false}
          aria-label={`${label} Combobox input`}
          data-anchor="input"
        />
        <Ariakit.ComboboxPopover
          aria-label={`${label} Combobox items`}
          flip={false}
          slide={false}
          gutter={16}
        >
          <Ariakit.ComboboxItem value="Apple" />
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <output aria-label={`${label} Combobox current anchor`}>
        {anchorElement()?.dataset.anchor || "none"}
      </output>
    </CaseLayout>
  );
}

function NonCompositeComboboxCases() {
  const [mounted, setMounted] = createSignal(false);

  return (
    <Show
      when={mounted()}
      fallback={
        <CaseLayout>
          <Ariakit.Button onClick={() => setMounted(true)}>
            Mount non-composite Comboboxes
          </Ariakit.Button>
        </CaseLayout>
      }
    >
      <>
        <NonCompositeComboboxCase />
        <NonCompositeComboboxCase explicit />
      </>
    </Show>
  );
}

function PinnedPopoverCase() {
  let firstRef: HTMLButtonElement | undefined;
  let secondRef: HTMLButtonElement | undefined;
  const store = Ariakit.createPopoverStore({ placement: "right" });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");

  return (
    <CaseLayout>
      <div>
        <Ariakit.Button
          onClick={() => {
            store.setDisclosureElement(firstRef ?? null);
            store.setAnchorElement(firstRef ?? null);
            store.show();
          }}
        >
          Pin popover to first trigger
        </Ariakit.Button>
        <Ariakit.Button
          onClick={() => store.setDisclosureElement(secondRef ?? null)}
        >
          Switch popover to second trigger
        </Ariakit.Button>
        <Ariakit.Button onClick={() => store.setDisclosureElement(null)}>
          Detach popover trigger
        </Ariakit.Button>
        <Ariakit.Button onClick={() => store.setAnchorElement(null)}>
          Unpin popover
        </Ariakit.Button>
      </div>
      <Ariakit.Button
        ref={(node) => {
          firstRef = node;
        }}
        data-anchor="first"
      >
        First popover trigger
      </Ariakit.Button>
      <Ariakit.Button
        ref={(node) => {
          secondRef = node;
        }}
        data-anchor="second"
      >
        Second popover trigger
      </Ariakit.Button>
      <Ariakit.Popover
        store={store}
        aria-label="Pinned popover details"
        autoFocusOnShow={false}
        hideOnInteractOutside={false}
        flip={false}
        slide={false}
        gutter={16}
      >
        Popover content
      </Ariakit.Popover>
      <output aria-label="Pinned popover current anchor">
        {anchorElement()?.dataset.anchor || "none"}
      </output>
    </CaseLayout>
  );
}

function PinnedComboboxCase() {
  let firstRef: HTMLInputElement | undefined;
  let secondRef: HTMLInputElement | undefined;
  const store = Ariakit.createComboboxStore({ placement: "right" });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");

  return (
    <CaseLayout>
      <div>
        <Ariakit.Button
          onClick={() => {
            store.setCompositeElement(firstRef ?? null);
            store.setAnchorElement(firstRef ?? null);
            store.show();
          }}
        >
          Pin combobox to first input
        </Ariakit.Button>
        <Ariakit.Button
          onClick={() => store.setCompositeElement(secondRef ?? null)}
        >
          Switch combobox to second input
        </Ariakit.Button>
        <Ariakit.Button onClick={() => store.setCompositeElement(null)}>
          Detach combobox input
        </Ariakit.Button>
        <Ariakit.Button onClick={() => store.setAnchorElement(null)}>
          Unpin combobox
        </Ariakit.Button>
      </div>
      <input
        ref={(node) => {
          firstRef = node;
        }}
        aria-label="First search"
        data-anchor="first"
      />
      <input
        ref={(node) => {
          secondRef = node;
        }}
        aria-label="Second search"
        data-anchor="second"
      />
      <Ariakit.ComboboxPopover
        store={store}
        aria-label="Pinned combobox items"
        hideOnInteractOutside={false}
        flip={false}
        slide={false}
        gutter={16}
      >
        <Ariakit.ComboboxItem value="Apple" />
      </Ariakit.ComboboxPopover>
      <output aria-label="Pinned combobox current anchor">
        {anchorElement()?.dataset.anchor || "none"}
      </output>
    </CaseLayout>
  );
}

function ReplacedSelectCase() {
  const [selectKey, setSelectKey] = createSignal(1);
  const store = Ariakit.createComboboxStore({
    defaultSelectedValue: "Apple",
    placement: "right",
  });
  const anchorElement = Ariakit.useStoreState(store, "anchorElement");

  return (
    <CaseLayout>
      <Ariakit.ComboboxProvider store={store}>
        <Ariakit.ComboboxAnchor data-anchor="explicit">
          Replaced select anchor
        </Ariakit.ComboboxAnchor>
        <Show keyed when={selectKey()}>
          {(_key) => (
            <Ariakit.ComboboxSelect
              aria-label="Replaced select"
              data-anchor="select"
            />
          )}
        </Show>
        <Ariakit.ComboboxPopover
          aria-label="Replaced select items"
          flip={false}
          slide={false}
          gutter={16}
        >
          <Ariakit.ComboboxItem value="Apple" />
          <Ariakit.ComboboxItem value="Orange" />
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <Ariakit.Button onClick={() => setSelectKey((key) => key + 1)}>
        Replace select
      </Ariakit.Button>
      <output aria-label="Replaced select current anchor">
        {anchorElement()?.dataset.anchor || "none"}
      </output>
    </CaseLayout>
  );
}

function PopoverContextPlacement() {
  const store = Ariakit.usePopoverContext();

  return (
    <output aria-label="Scoped Combobox context">
      {store?.getState().placement}
    </output>
  );
}

function ScopedComboboxDisclosureCase() {
  const store = Ariakit.createComboboxStore({ placement: "right" });

  return (
    <Ariakit.PopoverProvider placement="left">
      <Ariakit.ComboboxDisclosure store={store}>
        Scoped Combobox Disclosure
        <PopoverContextPlacement />
      </Ariakit.ComboboxDisclosure>
    </Ariakit.PopoverProvider>
  );
}

export default function Example() {
  return (
    <>
      <PopoverCase label="Disclosure first" />
      <PopoverCase label="Anchor first" anchorFirst />
      <MenuCase />
      <HoverMenuCase />
      <SelectCase />
      <ComboboxCase type="explicit" />
      <ComboboxCase type="input" />
      <ComboboxCase type="disclosure" />
      <NonCompositeComboboxCases />
      <HovercardCase />
      <ScopedComboboxDisclosureCase />
      <ChangingDisclosureRefCase />
      <PinnedPopoverCase />
      <PinnedComboboxCase />
      <ReplacedSelectCase />
    </>
  );
}
