import * as Ariakit from "@ariakit/solid";
import { useComboboxItem } from "@ariakit/solid-components/combobox/combobox-item";
import { ComboboxRenderer } from "@ariakit/solid-components/combobox/combobox-renderer";
import { shallowEqual } from "@ariakit/utils";
import type { JSX } from "@solidjs/web";
import {
  Show,
  createMemo,
  createEffect,
  onSettled,
  createSignal,
  omit,
} from "solid-js";

const fruits = [
  "Apple",
  "Apricot",
  "Avocado",
  "Cherry",
  "Clementine",
  "Coconut",
  "Cranberry",
  "Date",
  "Dragon fruit",
  "Durian",
  "Elderberry",
  "Fig",
  "Grape",
  "Grapefruit",
  "Guava",
  "Honeydew",
  "Jackfruit",
  "Kiwi",
  "Kumquat",
  "Lemon",
  "Lime",
  "Lychee",
  "Mango",
  "Melon",
  "Nectarine",
  "Orange",
  "Papaya",
  "Peach",
  "Pear",
  "Pineapple",
  "Plum",
  "Pomegranate",
  "Quince",
  "Raspberry",
  "Strawberry",
  "Watermelon",
];

const rendererItems = fruits.map((value) => ({
  id: `renderer-${value.toLowerCase().replace(/\s+/g, "-")}`,
  value,
}));

function slugify(value: string) {
  return value.toLowerCase().replace(/\s+/g, "-");
}

interface FruitItemsProps {
  /**
   * Renders explicit item ids, so an item that is replaced comes back under the
   * id the store already points at. Solid generates a new id per mount, which
   * would make the replacement a different logical item.
   */
  idPrefix?: string;
}

function FruitItems({ idPrefix }: FruitItemsProps) {
  return (
    <>
      {fruits.map((fruit) => (
        <Ariakit.ComboboxItem
          id={idPrefix ? `${idPrefix}-${slugify(fruit)}` : undefined}
          value={fruit}
          style={{
            display: "block",
            padding: "4px 8px",
          }}
        />
      ))}
    </>
  );
}

/**
 * Renders the fruit list under a fresh key every time the popup opens, the way
 * an app that swaps in a freshly loaded list does. Every item node is replaced
 * while the popup is still being positioned, but their ids keep pointing at the
 * same logical items.
 */
function RemountingFruitItems({ idPrefix }: FruitItemsProps) {
  const combobox = Ariakit.useComboboxContext();
  const mounted = Ariakit.useStoreState(combobox, "mounted");
  const [generation, setGeneration] = createSignal(0);

  createEffect(mounted, (isMounted) => {
    if (!isMounted) return;
    // Remount when the external combobox store starts a mounted cycle.
    setGeneration((value) => value + 1);
  });

  return (
    <Show keyed when={generation() + 1}>
      {(_key) => <FruitItems idPrefix={idPrefix} />}
    </Show>
  );
}

interface RefreshListButtonProps {
  /** The item the refreshed list highlights. */
  activeId: string;
  label: string;
  onRefresh: () => void;
}

/**
 * Refreshes the list and highlights a different item in one action, the way an
 * app that re-runs its query and points at the new best match does. Neither
 * half moves, so neither supersedes the request this fixture parks, and that
 * request carries no `id`, so a changed active item doesn't end it either.
 *
 * The highlight is a synchronous store write and the replacement only lands on
 * the commit after it, which is what puts the new active item in place before
 * anything resolves again. Deferring the highlight would remove that ordering,
 * and with it the only thing a re-resolution could get wrong.
 */
function RefreshListButton({
  activeId,
  label,
  onRefresh,
}: RefreshListButtonProps) {
  const combobox = Ariakit.useComboboxContext();

  return (
    // Refuses the focus a click would take, because moving focus out of the
    // composite abandons the request this exists to exercise.
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        combobox?.setActiveId(activeId);
        onRefresh();
      }}
    >
      {`Refresh ${label} list`}
    </button>
  );
}

interface FixtureProps {
  /**
   * Whether the popup takes focus once it is placed. Turning it off leaves the
   * presentation as the only thing that can bring an item into view.
   */
  autoFocusOnShow?: boolean;
  defaultSelectedValue: string | string[];
  focusTarget?: boolean;
  focusTrapTarget?: boolean;
  /**
   * Holds the popup in its positioning window until a control releases it, so a
   * presentation stays parked while something else acts on the popup. Releasing
   * only ends the wait: this never calls the positioning it is handed, so the
   * popup stays at its pre-placement origin, away from its select.
   */
  holdPlacement?: boolean;
  input?: boolean;
  /** Renders explicit item ids under this prefix. */
  itemIdPrefix?: string;
  /** Keeps the popup open while focus leaves it. */
  keepOpen?: boolean;
  label: string;
  listScrollport?: boolean;
  nestedScrollports?: boolean;
  moveFocusOnOpen?: boolean;
  /** Puts the element focus moves to outside the popup instead of inside it. */
  outsideFocusTarget?: boolean;
  /**
   * Drops the popup's own scrollport so the nearest scrollport for its items is
   * the page, which is what makes a stale presentation move the page rather
   * than the popup's list.
   */
  pageScrollport?: boolean;
  popupStyle?: JSX.CSSProperties;
  /**
   * Adds a control that highlights this item and replaces every item node under
   * a stable id. Its replacement half is ignored alongside
   * `remountItemsOnOpen`, which owns the item keys.
   */
  refreshListActiveId?: string;
  /** Replaces every item node under a stable id while the popup opens. */
  remountItemsOnOpen?: boolean;
  showFocusHistory?: boolean;
  unmountOnHide?: boolean;
  virtualFocus?: boolean;
}

function Fixture({
  autoFocusOnShow,
  defaultSelectedValue,
  focusTarget,
  focusTrapTarget,
  holdPlacement,
  input,
  itemIdPrefix,
  keepOpen,
  label,
  listScrollport,
  nestedScrollports,
  moveFocusOnOpen,
  outsideFocusTarget,
  pageScrollport,
  popupStyle,
  refreshListActiveId,
  remountItemsOnOpen,
  showFocusHistory,
  unmountOnHide,
  virtualFocus,
}: FixtureProps) {
  let focusTargetRef: HTMLElement | null = null;
  const [focusHistory, setFocusHistory] = createSignal<string[]>([]);

  const recordFocus = (target: string) => {
    if (!showFocusHistory) return;
    setFocusHistory((history) => [...history, target]);
  };

  const setFocusTarget = (element: HTMLElement | null) => {
    focusTargetRef = element;
  };

  let releaseRef: (() => void) | null = null;
  const [generation, setGeneration] = createSignal(0);

  const updatePosition = () =>
    new Promise<void>((resolve) => {
      releaseRef = resolve;
    });

  const renderItems = () => (
    <>
      {focusTarget && !outsideFocusTarget && (
        <Ariakit.ComboboxItem
          ref={setFocusTarget}
          style={{ display: "block", padding: "4px 8px" }}
          value="Focus target"
        />
      )}
      {remountItemsOnOpen ? (
        <RemountingFruitItems idPrefix={itemIdPrefix} />
      ) : (
        <Show keyed when={generation() + 1}>
          {(_key) => <FruitItems idPrefix={itemIdPrefix} />}
        </Show>
      )}
      {/* An item rendered without a value, at the end of the list so it's
      always out of view. */}
      <Ariakit.ComboboxItem style={{ display: "block", padding: "4px 8px" }}>
        {`No ${label.toLowerCase()}`}
      </Ariakit.ComboboxItem>
    </>
  );

  return (
    <Ariakit.ComboboxProvider<string | string[]>
      defaultSelectedValue={defaultSelectedValue}
      virtualFocus={virtualFocus}
    >
      <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
      {showFocusHistory && (
        <p
          style={{
            background: "white",
            border: "1px solid gray",
            "box-sizing": "border-box",
            padding: "8px",
            width: "320px",
          }}
        >
          Open the select. Expected focus history: input → focus target. An
          extra input means the popup pulled focus back. Current focus history:{" "}
          <output aria-label={`${label} focus history`}>
            {focusHistory().length ? focusHistory().join(" → ") : "none"}
          </output>
        </p>
      )}
      <Ariakit.ComboboxSelect style={{ display: "block" }} />
      <Ariakit.ComboboxPopover
        autoFocusOnShow={autoFocusOnShow}
        {...(holdPlacement ? { updatePosition } : null)}
        unmountOnHide={unmountOnHide}
        hideOnInteractOutside={!keepOpen}
        // A popup that is taller than the viewport would otherwise be flipped
        // above the select, which puts the last items back in view.
        flip={!pageScrollport}
        gutter={4}
        sameWidth
        style={{
          background: "white",
          border: "1px solid gray",
          ...(pageScrollport || listScrollport
            ? null
            : {
                "max-height": nestedScrollports ? "160px" : "120px",
                overflow: "auto",
              }),
          ...popupStyle,
        }}
      >
        {input && (
          <Ariakit.ComboboxInput
            aria-label={`Search ${label}`}
            onFocus={() => {
              recordFocus("input");
              if (!moveFocusOnOpen) return;

              queueMicrotask(() => {
                // An in-popup target is meant to be scrolled into its popup by
                // this focus. A page-level one is not: letting the browser
                // scroll to it would put the fixture's own movement in the way
                // of what the test measures.
                focusTargetRef?.focus({
                  preventScroll: outsideFocusTarget,
                });
              });
            }}
          />
        )}
        {listScrollport || nestedScrollports ? (
          <>
            {nestedScrollports && (
              <p style={{ height: "200px", margin: "0px" }}>Available fruit</p>
            )}
            <Ariakit.ComboboxList
              style={{ "max-height": "120px", overflow: "auto" }}
            >
              {renderItems()}
            </Ariakit.ComboboxList>
          </>
        ) : (
          renderItems()
        )}
      </Ariakit.ComboboxPopover>
      {focusTarget && outsideFocusTarget && (
        <button
          data-focus-trap={focusTrapTarget ? "" : undefined}
          type="button"
          tabindex={0}
          ref={setFocusTarget}
          onFocus={() => recordFocus("focus target")}
        >
          {`${label} focus target`}
        </button>
      )}
      {refreshListActiveId && (
        <RefreshListButton
          activeId={refreshListActiveId}
          label={label}
          onRefresh={() => setGeneration((value) => value + 1)}
        />
      )}
      {holdPlacement && (
        // Refuses focus for the same reason as `RefreshListButton`.
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            releaseRef?.();
            releaseRef = null;
          }}
        >
          {`Finish ${label} positioning`}
        </button>
      )}
    </Ariakit.ComboboxProvider>
  );
}

function RenderCountedComboboxItem() {
  const props = useComboboxItem({
    value: "Apple",
    children: "Apple",
    style: { display: "block", padding: "4px 8px" },
  });

  // Count committed changes to the rendered item props.
  const rendered = createMemo(() => ({ ...props }), { equals: shallowEqual });
  const [renderCount, setRenderCount] = createSignal(0);

  createEffect(rendered, () => {
    setRenderCount((count) => count + 1);
  });

  return <Ariakit.Role {...props} data-render-count={renderCount()} />;
}

function ItemRenderCountFixture() {
  return (
    <Ariakit.ComboboxProvider defaultSelectedValue="Mango">
      <Ariakit.ComboboxSelectLabel>
        Render-counted fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect />
      <Ariakit.ComboboxPopover autoFocusOnShow={false} unmountOnHide={false}>
        <RenderCountedComboboxItem />
        <Ariakit.ComboboxItem value="Mango">Mango</Ariakit.ComboboxItem>
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function VirtualizedSelectFixture() {
  const combobox = Ariakit.createComboboxStore({
    defaultItems: rendererItems,
    defaultSelectedValue: "Apple",
    selectOnMove: true,
  });

  return (
    <>
      <Ariakit.ComboboxSelectLabel store={combobox}>
        Virtualized fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={combobox} />
      <Ariakit.ComboboxPopover
        store={combobox}
        style={{
          background: "white",
          border: "1px solid gray",
          "max-height": "120px",
          overflow: "auto",
        }}
      >
        <ComboboxRenderer
          store={combobox}
          items={rendererItems}
          itemSize={32}
          overscan={0}
        >
          {(item) => (
            <Ariakit.ComboboxItem
              {...omit(item, "value")}
              value={item.value}
              style={{
                ...item.style,
                "box-sizing": "border-box",
                display: "block",
                height: "32px",
                padding: "4px 8px",
              }}
            />
          )}
        </ComboboxRenderer>
      </Ariakit.ComboboxPopover>
    </>
  );
}

function ProgrammaticOpenAfterMoveFixture() {
  const combobox = Ariakit.createComboboxStore({
    defaultSelectedValue: "Mango",
  });

  return (
    <>
      <Ariakit.ComboboxSelectLabel store={combobox}>
        Programmatic fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={combobox} />
      <button
        type="button"
        tabindex={0}
        onClick={() => combobox.move("programmatic-mango")}
      >
        Move programmatic fruit
      </button>
      <button type="button" tabindex={0} onClick={combobox.show}>
        Open programmatic fruit
      </button>
      <Ariakit.ComboboxPopover
        store={combobox}
        autoFocusOnShow={false}
        hideOnInteractOutside={false}
        style={{
          background: "white",
          border: "1px solid gray",
          "max-height": "120px",
          overflow: "auto",
        }}
      >
        <FruitItems idPrefix="programmatic" />
      </Ariakit.ComboboxPopover>
    </>
  );
}

function TwoAxisOverflowFixture() {
  const combobox = Ariakit.createComboboxStore({
    defaultSelectedValue: "Mango",
  });

  return (
    <>
      <Ariakit.ComboboxSelectLabel store={combobox}>
        Two-axis fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={combobox} />
      <Ariakit.ComboboxPopover
        store={combobox}
        autoFocusOnShow={false}
        style={{
          background: "white",
          border: "1px solid gray",
          "max-height": "120px",
          overflow: "auto",
          "scroll-behavior": "smooth",
          width: "120px",
        }}
      >
        {fruits.map((fruit) => (
          <Ariakit.ComboboxItem
            value={fruit}
            style={{
              display: "block",
              "margin-left": "200px",
              padding: "4px 8px",
              width: "100px",
            }}
          />
        ))}
      </Ariakit.ComboboxPopover>
    </>
  );
}

function NestedInlineScrollportFixture() {
  const combobox = Ariakit.createComboboxStore({
    defaultSelectedValue: "Mango",
  });

  return (
    <>
      <Ariakit.ComboboxSelectLabel store={combobox}>
        Nested-inline fruit
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={combobox} />
      <Ariakit.ComboboxPopover
        store={combobox}
        autoFocusOnShow={false}
        style={{
          background: "white",
          border: "1px solid gray",
          overflow: "auto",
          width: "120px",
        }}
      >
        <Ariakit.ComboboxList
          style={{
            "max-height": "120px",
            "overflow-y": "auto",
            width: "300px",
          }}
        >
          {fruits.map((fruit) => (
            <Ariakit.ComboboxItem
              value={fruit}
              style={{
                display: "block",
                "margin-left": "200px",
                padding: "4px 8px",
                width: "100px",
              }}
            />
          ))}
        </Ariakit.ComboboxList>
      </Ariakit.ComboboxPopover>
    </>
  );
}

function OversizedInlineOverflowFixture({
  direction,
}: {
  direction: "ltr" | "rtl";
}) {
  const combobox = Ariakit.createComboboxStore({
    defaultSelectedValue: "Mango",
  });
  const label = `Oversized ${direction.toUpperCase()} fruit`;

  return (
    <>
      <Ariakit.ComboboxSelectLabel store={combobox}>
        {label}
      </Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect store={combobox} />
      <Ariakit.ComboboxPopover
        store={combobox}
        autoFocusOnShow={false}
        style={{
          background: "white",
          border: "1px solid gray",
          direction,
          "max-height": "120px",
          overflow: "auto",
          width: "120px",
        }}
      >
        {fruits.map((fruit) => (
          <Ariakit.ComboboxItem
            value={fruit}
            style={{
              display: "block",
              "margin-inline-start": "60px",
              padding: "4px 8px",
              width: "200px",
            }}
          />
        ))}
      </Ariakit.ComboboxPopover>
    </>
  );
}

interface ProviderStoreFixtureProps {
  autoFocusOnShow?: boolean;
  label: string;
  /**
   * The component that receives the store through its `store` prop. The other
   * one reads it from the provider, which wraps it in a store of its own.
   */
  storeOn: "select" | "popover";
}

function ProviderStoreFixture({
  autoFocusOnShow,
  label,
  storeOn,
}: ProviderStoreFixtureProps) {
  const combobox = Ariakit.createComboboxStore({
    defaultSelectedValue: "Mango",
  });

  return (
    <Ariakit.ComboboxProvider<string | string[]> store={combobox}>
      <Ariakit.ComboboxSelectLabel>{label}</Ariakit.ComboboxSelectLabel>
      <Ariakit.ComboboxSelect
        store={storeOn === "select" ? combobox : undefined}
      />
      <Ariakit.ComboboxPopover
        store={storeOn === "popover" ? combobox : undefined}
        autoFocusOnShow={autoFocusOnShow}
        style={{
          background: "white",
          border: "1px solid gray",
          "max-height": "120px",
          overflow: "auto",
        }}
      >
        <FruitItems />
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function SelectElementSwapFixture() {
  const combobox = Ariakit.createComboboxStore({
    defaultSelectedValue: "Mango",
  });
  const open = Ariakit.useStoreState(combobox, "open");

  return (
    <Ariakit.ComboboxProvider<string | string[]> store={combobox}>
      <Ariakit.ComboboxSelectLabel>Swapping fruit</Ariakit.ComboboxSelectLabel>
      {/* The key replaces the select's DOM node when the popup opens. */}
      <Ariakit.ComboboxSelect
        render={(props) => (
          <Show keyed when={open() ? "open" : "closed"}>
            {(_key) => <button {...props} />}
          </Show>
        )}
      />
      <Ariakit.ComboboxPopover
        style={{
          background: "white",
          border: "1px solid gray",
          "max-height": "120px",
          overflow: "auto",
        }}
      >
        <FruitItems />
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

function NativeAutoFocusFixture() {
  const dialog = Ariakit.createDialogStore();
  let shadowHostRef: HTMLDivElement | null = null;
  let focusTargetRef: HTMLInputElement | null = null;
  const [focusHistory, setFocusHistory] = createSignal<string[]>([]);

  const recordFocus = (target: string) => {
    setFocusHistory((history) => [...history, target]);
  };

  onSettled(() => {
    const host = shadowHostRef;
    if (!host) return;

    const root = host.shadowRoot || host.attachShadow({ mode: "open" });
    const nestedHost = host.ownerDocument.createElement("div");
    const nestedRoot = nestedHost.attachShadow({ mode: "open" });
    const input = host.ownerDocument.createElement("input");
    input.setAttribute("aria-label", "Native auto-focus shadow target");

    const onFocus = () => {
      setFocusHistory((history) => [...history, "shadow target"]);
    };

    input.addEventListener("focus", onFocus);
    nestedRoot.append(input);
    root.append(nestedHost);
    focusTargetRef = input;

    return () => {
      focusTargetRef = null;
      input.removeEventListener("focus", onFocus);
      nestedHost.remove();
    };
  });

  return (
    <>
      <Ariakit.DialogDisclosure store={dialog}>
        Native auto-focus dialog
      </Ariakit.DialogDisclosure>
      <div
        ref={(node) => {
          shadowHostRef = node;
        }}
      />
      <p>
        Open the dialog. Expected focus history: input → shadow target. An extra
        input means the dialog pulled focus back. Current focus history:{" "}
        <output aria-label="Native auto-focus history">
          {focusHistory().length ? focusHistory().join(" → ") : "none"}
        </output>
      </p>
      <Ariakit.Dialog
        store={dialog}
        hideOnInteractOutside={false}
        modal={false}
        portal={false}
        unmountOnHide
      >
        <input
          aria-label="Native auto-focus input"
          autofocus
          onFocus={() => {
            recordFocus("input");
            focusTargetRef?.focus();
          }}
        />
      </Ariakit.Dialog>
    </>
  );
}

function ShadowRootDialogFixture() {
  let shadowHostRef: HTMLDivElement | null = null;
  let initialFocusRef: HTMLInputElement | null = null;
  const [open, setOpen] = createSignal(false);
  const [portalElement, setPortalElement] = createSignal<HTMLElement | null>(
    null,
  );
  const [focusHistory, setFocusHistory] = createSignal<string[]>([]);

  const recordFocus = (target: string) => {
    setFocusHistory((history) => [...history, target]);
  };

  onSettled(() => {
    const host = shadowHostRef;
    if (!host) return;

    const root = host.shadowRoot || host.attachShadow({ mode: "open" });
    const portal = host.ownerDocument.createElement("div");
    root.append(portal);
    setPortalElement(portal);
    return () => portal.remove();
  });

  return (
    <>
      <button
        type="button"
        disabled={!portalElement()}
        onClick={() => {
          setFocusHistory([]);
          setOpen(true);
        }}
      >
        Open shadow-root focus dialog
      </button>
      <div
        ref={(node) => {
          shadowHostRef = node;
        }}
        data-shadow-root-dialog-host
      />
      <p>
        Open the dialog. Expected focus history: app focus → initial focus. If
        the history stops at app focus, the shadow host hid that focus was still
        inside the dialog. Current focus history:{" "}
        <output aria-label="Shadow-root dialog focus history">
          {focusHistory().length ? focusHistory().join(" → ") : "none"}
        </output>
      </p>
      {portalElement() && (
        <Ariakit.Portal portalElement={portalElement()}>
          <Ariakit.Dialog
            aria-label="Shadow-root focus dialog"
            hideOnInteractOutside={false}
            initialFocus={() => initialFocusRef}
            modal={false}
            onClose={() => setOpen(false)}
            open={open()}
            portal={false}
            unmountOnHide
          >
            <input
              aria-label="Shadow-root app focus field"
              ref={(node) => queueMicrotask(() => node.focus())}
              autofocus
              onFocus={() => recordFocus("app focus")}
            />
            <input
              ref={(node) => {
                initialFocusRef = node;
              }}
              aria-label="Shadow-root initial focus field"
              onFocus={() => recordFocus("initial focus")}
            />
          </Ariakit.Dialog>
        </Ariakit.Portal>
      )}
    </>
  );
}

function IframeDialogFixture() {
  const dialog = Ariakit.createDialogStore();
  let initialFocusRef: HTMLInputElement | null = null;
  let dialogFocusRef: HTMLInputElement | null = null;
  let frameRef: HTMLIFrameElement | null = null;
  let iframeFocusRef: HTMLInputElement | null = null;
  const [frameBody, setFrameBody] = createSignal<HTMLElement | null>(null);
  const [focusHistory, setFocusHistory] = createSignal<string[]>([]);

  const setFrame = (element: HTMLIFrameElement | null) => {
    frameRef = element;
    queueMicrotask(() => setFrameBody(element?.contentDocument?.body ?? null));
  };

  const recordFocus = (target: string) => {
    setFocusHistory((history) => [...history, target]);
  };

  return (
    <>
      <Ariakit.DialogDisclosure
        store={dialog}
        disabled={!frameBody()}
        onClick={() => setFocusHistory([])}
      >
        Open iframe focus dialog
      </Ariakit.DialogDisclosure>
      <p>
        Open the dialog. Expected focus history: dialog focus → iframe focus →
        initial focus. If the history stops at iframe focus, the frame hid that
        focus was still inside the dialog. Current focus history:{" "}
        <output aria-label="Iframe dialog focus history">
          {focusHistory().length ? focusHistory().join(" → ") : "none"}
        </output>
      </p>
      <Ariakit.Dialog
        store={dialog}
        aria-label="Iframe focus dialog"
        autoFocusOnShow={() => {
          // Stage an app-owned handoff before Dialog queues initial focus.
          dialogFocusRef?.focus();
          // Firefox needs the browsing context activated before its field can
          // receive focus from the parent document.
          frameRef?.contentWindow?.focus();
          iframeFocusRef?.focus();
          return true;
        }}
        hideOnInteractOutside={false}
        initialFocus={() => initialFocusRef}
        modal={false}
        portal={false}
        unmountOnHide={false}
      >
        <iframe ref={setFrame} title="Initial focus frame" tabindex={0} />
        <Show keyed when={frameBody()}>
          {(body) => {
            // The portalled input belongs to the iframe's DOM realm.
            const input = body.ownerDocument.createElement("input");
            input.setAttribute("aria-label", "Iframe app focus field");
            input.addEventListener("focus", () => recordFocus("iframe focus"));
            iframeFocusRef = input;

            return (
              <Ariakit.Portal portalElement={body}>{input}</Ariakit.Portal>
            );
          }}
        </Show>
        <input
          ref={(node) => {
            dialogFocusRef = node;
          }}
          aria-label="Iframe dialog focus field"
          onFocus={() => recordFocus("dialog focus")}
        />
        <input
          ref={(node) => {
            initialFocusRef = node;
          }}
          aria-label="Iframe initial focus field"
          onFocus={() => recordFocus("initial focus")}
        />
      </Ariakit.Dialog>
    </>
  );
}

function StoreSwapFixture() {
  const dialogA = Ariakit.createDialogStore();
  const dialogB = Ariakit.createDialogStore();
  const [dialog, setDialog] = createSignal(dialogA);
  const [dialogName, setDialogName] = createSignal("A");
  const [focusHistory, setFocusHistory] = createSignal<string[]>([]);
  let initialFocusRef: HTMLInputElement | null = null;

  const recordFocus = (target: string) => {
    setFocusHistory((history) => [...history, target]);
  };

  const showDialog = (name: string, nextDialog: typeof dialogA) => {
    setDialogName(name);
    setDialog(nextDialog);
    nextDialog.show();
  };

  return (
    <>
      <button
        type="button"
        tabindex={0}
        onFocus={() => recordFocus("open store A")}
        onClick={() => showDialog("A", dialogA)}
      >
        Open store A
      </button>
      <button
        type="button"
        tabindex={0}
        onFocus={() => recordFocus("open store B")}
        onClick={() => showDialog("B", dialogB)}
      >
        Open store B
      </button>
      <p>
        Open store A, then store B. Expected focus history: open store A → store
        A input → open store B → store B input. Current focus history:{" "}
        <output aria-label="Store swap focus history">
          {focusHistory().length ? focusHistory().join(" → ") : "none"}
        </output>
      </p>
      <Ariakit.Dialog
        store={dialog()}
        hideOnInteractOutside={false}
        initialFocus={() => initialFocusRef}
        modal={false}
        portal={false}
      >
        <input
          ref={(node) => {
            initialFocusRef = node;
          }}
          aria-label={`Store ${dialogName()} initial focus`}
          onFocus={() => recordFocus(`store ${dialogName()} input`)}
        />
      </Ariakit.Dialog>
    </>
  );
}

function DisclosureSwapFixture() {
  const dialog = Ariakit.createDialogStore();
  let previousDisclosureRef: HTMLButtonElement | null = null;
  let replacementDisclosureRef: HTMLButtonElement | null = null;
  let initialFocusRef: HTMLInputElement | null = null;
  const [focusHistory, setFocusHistory] = createSignal<string[]>([]);

  const recordFocus = (target: string) => {
    setFocusHistory((history) => [...history, target]);
  };

  return (
    <>
      <button
        ref={(node) => {
          previousDisclosureRef = node;
        }}
        type="button"
        onFocus={() => recordFocus("previous disclosure")}
        onClick={(event) => {
          setFocusHistory([]);
          dialog.setDisclosureElement(event.currentTarget);
          dialog.show();
        }}
      >
        Open disclosure swap dialog
      </button>
      <button
        ref={(node) => {
          replacementDisclosureRef = node;
        }}
        type="button"
      >
        Replacement disclosure
      </button>
      <p>
        Open the dialog. Expected focus history: input → previous disclosure. An
        extra input means delayed auto-focus used the stale disclosure. Current
        focus history:{" "}
        <output aria-label="Disclosure swap focus history">
          {focusHistory().length ? focusHistory().join(" → ") : "none"}
        </output>
      </p>
      <Ariakit.Dialog
        store={dialog}
        autoFocusOnShow={() => {
          queueMicrotask(() => {
            dialog.setDisclosureElement(replacementDisclosureRef);
            previousDisclosureRef?.focus();
          });

          return true;
        }}
        hideOnInteractOutside={false}
        initialFocus={() => initialFocusRef}
        modal={false}
        portal={false}
        unmountOnHide
      >
        <input
          ref={(node) => {
            initialFocusRef = node;
          }}
          aria-label="Disclosure swap input"
          autofocus
          onFocus={() => recordFocus("input")}
        />
      </Ariakit.Dialog>
    </>
  );
}

export default function Example() {
  return (
    <>
      <Fixture defaultSelectedValue={["Apple"]} label="Selected fruit" />
      <Fixture defaultSelectedValue="Apple" label="Single selected fruit" />
      <div style={{ "margin-top": "200px" }}>
        <Fixture defaultSelectedValue="Mango" label="Centered fruit" />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Mango"
          label="Nested-list centered fruit"
          listScrollport
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Mango"
          input
          label="Centered filterable fruit"
          virtualFocus={false}
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Mango"
          label="Centered unmounted fruit"
          unmountOnHide
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Mango"
          label="Scaled centered fruit"
          popupStyle={{ scale: "0.8" }}
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Watermelon"
          input
          label="Filterable fruit"
          virtualFocus={false}
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Watermelon"
          focusTarget
          input
          label="Focus moving filterable fruit"
          moveFocusOnOpen
          virtualFocus={false}
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        {/* The popup unmounts while hidden, so the select element is briefly
        the composite again on each open. */}
        <Fixture
          defaultSelectedValue="Watermelon"
          focusTarget
          input
          label="Focus moving unmounted fruit"
          moveFocusOnOpen
          unmountOnHide
          virtualFocus={false}
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Watermelon"
          input
          label="Touch filterable fruit"
        />
      </div>
      {/* Virtual focus, and focus leaves the popup entirely while it is still
      being positioned. The presentation the open scheduled must be abandoned
      rather than pulling focus back, and it must not move the page on its way
      out. */}
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Watermelon"
          focusTarget
          input
          label="Escaping fruit"
          moveFocusOnOpen
          outsideFocusTarget
          unmountOnHide
        />
      </div>
      {/* The same escape, against a popup that keeps itself open and has no
      scrollport of its own. Nothing left to scroll but the page, so a
      presentation that outlives the escape is visible as a page jump. */}
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Watermelon"
          focusTarget
          input
          keepOpen
          label="Page escaping fruit"
          moveFocusOnOpen
          outsideFocusTarget
          pageScrollport
          unmountOnHide
        />
      </div>
      {/* Both variants below turn off the popup's own initial focus, so the
      presentation the open scheduled is the only thing left that can bring the
      selected item into view. They differ only in whether the item nodes are
      replaced while the popup is still being positioned: "Persisting fruit"
      keeps them, "Remounting fruit" replaces every one of them. */}
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          autoFocusOnShow={false}
          defaultSelectedValue="Watermelon"
          itemIdPrefix="persisting"
          label="Persisting fruit"
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          autoFocusOnShow={false}
          defaultSelectedValue="Watermelon"
          itemIdPrefix="remounting"
          label="Remounting fruit"
          remountItemsOnOpen
        />
      </div>
      {/* The replacement is driven by a control rather than the open, so it can
      land once the active item has already moved on. The request adopted the
      selected item and nothing abandoned it, so it stays on that one: the newly
      highlighted item is not a presentation target and was never asked for. */}
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          autoFocusOnShow={false}
          defaultSelectedValue="Watermelon"
          holdPlacement
          itemIdPrefix="parked"
          keepOpen
          label="Parked fruit"
          refreshListActiveId="parked-apple"
        />
      </div>
      {/* The popup stays open after focus leaves, so Dialog's delayed
          auto-focus must not pull focus back into it. */}
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Watermelon"
          focusTarget
          input
          keepOpen
          label="Focus escaping fruit"
          moveFocusOnOpen
          outsideFocusTarget
          pageScrollport
          showFocusHistory
          unmountOnHide
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Watermelon"
          focusTarget
          focusTrapTarget
          input
          keepOpen
          label="Focus trap escaping fruit"
          moveFocusOnOpen
          outsideFocusTarget
          pageScrollport
          showFocusHistory
          unmountOnHide
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <NativeAutoFocusFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <ShadowRootDialogFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <IframeDialogFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <StoreSwapFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <DisclosureSwapFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          autoFocusOnShow={false}
          defaultSelectedValue="Mango"
          label="Nested-scrollports fruit"
          nestedScrollports
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          autoFocusOnShow={false}
          defaultSelectedValue="Watermelon"
          label="Page-scroll fruit"
          pageScrollport
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          defaultSelectedValue="Mango"
          label="Roving centered fruit"
          virtualFocus={false}
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <ItemRenderCountFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <VirtualizedSelectFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <ProgrammaticOpenAfterMoveFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <TwoAxisOverflowFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <NestedInlineScrollportFixture />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <OversizedInlineOverflowFixture direction="ltr" />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <OversizedInlineOverflowFixture direction="rtl" />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <ProviderStoreFixture label="Select-store fruit" storeOn="select" />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <ProviderStoreFixture label="Popover-store fruit" storeOn="popover" />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <SelectElementSwapFixture />
      </div>
      {/* Like "Persisting fruit", but the items unmount while the popup is
      hidden, so every open starts from a list scrolled to the top. */}
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          autoFocusOnShow={false}
          defaultSelectedValue="Watermelon"
          label="Unmounting fruit"
          unmountOnHide
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <ProviderStoreFixture
          autoFocusOnShow={false}
          label="Select-store persisting fruit"
          storeOn="select"
        />
      </div>
      <div style={{ "margin-top": "200px" }}>
        <ProviderStoreFixture
          autoFocusOnShow={false}
          label="Popover-store persisting fruit"
          storeOn="popover"
        />
      </div>
      {/* The input is the composite here, so the select has no composite focus
      handler to present the selected item even on the first open. */}
      <div style={{ "margin-top": "200px" }}>
        <Fixture
          autoFocusOnShow={false}
          defaultSelectedValue="Watermelon"
          input
          label="Filterable persisting fruit"
        />
      </div>
    </>
  );
}
