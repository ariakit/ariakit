import * as Ariakit from "@ariakit/solid";
import { createMemo, createSignal } from "solid-js";
import { fruits, FruitItems } from "./shared.solid.tsx";

function AnimatedPopover() {
  return (
    <Ariakit.SelectPopover
      portal
      sameWidth
      unmountOnHide
      gutter={4}
      style={{
        opacity: 1,
        transition: "opacity 100ms, scale 100ms, translate 100ms",
      }}
    >
      <FruitItems />
    </Ariakit.SelectPopover>
  );
}

export function LegacyPublicSelectAnimatedCase() {
  return (
    <Ariakit.SelectProvider defaultValue="Apple">
      <Ariakit.SelectLabel>Animated favorite fruit</Ariakit.SelectLabel>
      <Ariakit.Select />
      <AnimatedPopover />
    </Ariakit.SelectProvider>
  );
}

export function LegacyPublicSelectAnimatedStoreCase() {
  const select = Ariakit.createSelectStore({ defaultValue: "Apple" });
  const mounted = Ariakit.useStoreState(select, "mounted");

  return (
    <>
      <Ariakit.SelectLabel store={select}>
        Animated store favorite fruit
      </Ariakit.SelectLabel>
      <Ariakit.Select store={select} />
      {mounted() && (
        <Ariakit.SelectPopover
          store={select}
          portal
          sameWidth
          gutter={4}
          style={{
            opacity: 1,
            transition: "opacity 100ms, scale 100ms, translate 100ms",
          }}
        >
          <FruitItems />
        </Ariakit.SelectPopover>
      )}
    </>
  );
}

const positions = [
  ["Top Left", "Top Center", "Top Right"],
  ["Center Left", "Center", "Center Right"],
  ["Bottom Left", "Bottom Center", "Bottom Right"],
] as const;

interface PositionItemsProps {
  select: Ariakit.SelectStore;
}

function PositionItems({ select }: PositionItemsProps) {
  return (
    <>
      {positions.map((row) => (
        <Ariakit.SelectRow>
          {row.map((value) => (
            <Ariakit.SelectItem
              role="gridcell"
              value={value}
              focusOnHover={(event) => {
                if (event.type === "mouseleave") return false;
                select.move(event.currentTarget.id);
                return true;
              }}
            >
              {value}
            </Ariakit.SelectItem>
          ))}
        </Ariakit.SelectRow>
      ))}
    </>
  );
}

interface PositionSelectProps {
  label: string;
  select: Ariakit.SelectStore;
}

function PositionSelect({ label, select }: PositionSelectProps) {
  const value = Ariakit.useStoreState(select, "value");

  return (
    <>
      <Ariakit.SelectLabel store={select}>{label}</Ariakit.SelectLabel>
      <Ariakit.Select store={select} showOnKeyDown={false}>
        {value()}
        <Ariakit.SelectArrow />
      </Ariakit.Select>
      <Ariakit.SelectPopover store={select} role="grid">
        <PositionItems select={select} />
      </Ariakit.SelectPopover>
    </>
  );
}

export function LegacyPublicSelectGridCase() {
  const [value, setValue] = createSignal("Center");
  const select = Ariakit.createSelectStore({
    get value() {
      return value();
    },
    setValue,
    placement: "bottom",
    setValueOnMove: true,
  });

  return (
    <Ariakit.SelectProvider store={select}>
      <PositionSelect label="Controlled grid position" select={select} />
    </Ariakit.SelectProvider>
  );
}

export function LegacyPublicSelectGridStoreCase() {
  const select = Ariakit.createSelectStore({
    defaultValue: "Center",
    placement: "bottom",
    setValueOnMove: true,
  });

  return <PositionSelect label="Store grid position" select={select} />;
}

export function LegacyPublicSelectGroupCase() {
  return (
    <Ariakit.SelectProvider defaultValue="Apple">
      <Ariakit.SelectLabel>Grouped favorite food</Ariakit.SelectLabel>
      <Ariakit.Select />
      <Ariakit.SelectPopover gutter={4} sameWidth>
        <Ariakit.SelectGroup>
          <Ariakit.SelectGroupLabel>
            Fruits &amp; Vegetables
          </Ariakit.SelectGroupLabel>
          <Ariakit.SelectItem value="Apple" />
          <Ariakit.SelectItem value="Banana" />
        </Ariakit.SelectGroup>
        <Ariakit.SelectGroup>
          <Ariakit.SelectGroupLabel>Dairy</Ariakit.SelectGroupLabel>
          <Ariakit.SelectItem value="Milk" />
          <Ariakit.SelectItem value="Cheese" />
        </Ariakit.SelectGroup>
      </Ariakit.SelectPopover>
    </Ariakit.SelectProvider>
  );
}

const accounts = [
  ["harry.poe@example.com", "Harry Poe"],
  ["jane.doe@example.com", "Jane Doe"],
  ["john.doe@example.com", "John Doe"],
  ["sonia.poe@example.com", "Sonia Poe"],
] as const;

function Account(props: { email: string; name: string }) {
  return (
    <>
      <span>{props.name}</span>
      <small>{props.email}</small>
    </>
  );
}

export function LegacyPublicSelectItemCustomCase() {
  const [value, setValue] = createSignal("john.doe@example.com");
  const selected = createMemo(
    () => accounts.find(([email]) => email === value()) ?? accounts[0],
  );

  return (
    <Ariakit.SelectProvider setValueOnMove value={value()} setValue={setValue}>
      <Ariakit.SelectLabel>Legacy account</Ariakit.SelectLabel>
      <Ariakit.Select>
        <Account email={selected()[0]} name={selected()[1]} />
      </Ariakit.Select>
      <Ariakit.SelectPopover gutter={4} sameWidth>
        {accounts.map(([email, name]) => (
          <Ariakit.SelectItem value={email}>
            <Account email={email} name={name} />
          </Ariakit.SelectItem>
        ))}
      </Ariakit.SelectPopover>
    </Ariakit.SelectProvider>
  );
}

// An authored focusOnHover callback with a side effect: the consumer moves the
// composite from inside the predicate, like the select-grid example does. While
// the select is collapsed, the callback must not run at all, or the move would
// still activate the item, commit its value, and steal focus.
// https://github.com/ariakit/ariakit/issues/7120
export function LegacyPublicSelectCollapsedHoverCase() {
  const select = Ariakit.createSelectStore({ defaultValue: "Apple" });

  return (
    <>
      {/* Safari needs an explicit tabindex to focus the clicked button. */}
      <button type="button" tabindex={0}>
        Collapsed hover other control
      </button>
      <Ariakit.SelectProvider store={select}>
        <Ariakit.SelectLabel>Collapsed hover fruit</Ariakit.SelectLabel>
        <Ariakit.Select />
        <Ariakit.SelectList alwaysVisible aria-label="Collapsed hover options">
          {fruits.map((value) => (
            <Ariakit.SelectItem
              value={value}
              focusOnHover={(event) => {
                if (event.type === "mouseleave") return false;
                select.move(event.currentTarget.id);
                return true;
              }}
            />
          ))}
        </Ariakit.SelectList>
      </Ariakit.SelectProvider>
    </>
  );
}

// An authored focusOnHover callback that closes the select from inside the
// predicate. Built-in activation must stop when the callback itself collapses
// the popup, or the hovered item would become active after close.
// https://github.com/ariakit/ariakit/pull/7121#discussion_r3780074062
export function LegacyPublicSelectHideOnHoverCase() {
  const select = Ariakit.createSelectStore({ defaultValue: "Apple" });

  return (
    <Ariakit.SelectProvider store={select}>
      <Ariakit.SelectLabel>Hide-on-hover fruit</Ariakit.SelectLabel>
      <Ariakit.Select />
      <Ariakit.SelectList alwaysVisible aria-label="Hide-on-hover options">
        {fruits.map((value) => (
          <Ariakit.SelectItem
            value={value}
            focusOnHover={(event) => {
              if (event.type === "mouseleave") return false;
              select.hide();
              return true;
            }}
          />
        ))}
      </Ariakit.SelectList>
    </Ariakit.SelectProvider>
  );
}

export function LegacyPublicSelectListboxCase() {
  const select = Ariakit.createSelectStore({ open: true });

  return (
    <Ariakit.SelectList store={select}>
      <Ariakit.SelectItem
        focusOnHover={false}
        hideOnClick={false}
        value="Apple"
      />
      <Ariakit.SelectItem
        focusOnHover={false}
        hideOnClick={false}
        value="Banana"
      />
      <Ariakit.SelectItem
        focusOnHover={false}
        hideOnClick={false}
        value="Grape"
        disabled
      />
      <Ariakit.SelectItem
        focusOnHover={false}
        hideOnClick={false}
        value="Orange"
      />
    </Ariakit.SelectList>
  );
}
