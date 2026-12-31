import * as Ariakit from "@ariakit/solid";
import { Portal } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { createSignal, Show } from "solid-js";

const fruits = ["Apple", "Banana", "Orange"];
const blocks = ["Paragraph", "Heading", "List"];

const popupStyle = {
  background: "white",
  border: "1px solid gray",
  padding: "8px",
};

const dialogStyle = {
  ...popupStyle,
  position: "fixed",
  top: "24px",
  left: "24px",
} as const;

// The popups that use this style have a backdrop and stay above it.
const noteStyle = {
  ...popupStyle,
  position: "fixed",
  right: "24px",
  bottom: "24px",
} as const;

// The controls that use this style stay above the backdrop of a popup, so the
// pointer can reach them while that popup is open.
const raisedStyle = {
  position: "relative",
  "z-index": 1,
} as const;

// The popups that use this function close only on a click on their backdrop.
function isBackdropEvent(event: Event) {
  const target = event.target;
  if (!(target instanceof Element)) return false;
  return target.hasAttribute("data-backdrop");
}

// The popups that use this hook keep themselves open and count the close
// requests they get, like a popup that asks the user to confirm before it
// closes.
function createCloseRequests() {
  const [count, setCount] = createSignal(0);

  const onClose = (event: Event) => {
    event.preventDefault();
    setCount((count) => count + 1);
  };

  return [count, onClose] as const;
}

interface CloseRequestsProps {
  label: string;
  count: number;
}

function CloseRequests(props: CloseRequestsProps) {
  return <p>{`${props.label} close requests: ${props.count}`}</p>;
}

function ActionsMenu() {
  const [count, onClose] = createCloseRequests();

  return (
    <section>
      <CloseRequests label="Actions" count={count()} />
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Actions</Ariakit.MenuButton>
        <Ariakit.Menu onClose={onClose} style={popupStyle}>
          <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
          <Ariakit.MenuItem>Share</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </section>
  );
}

function ProfileHovercard() {
  const [count, onClose] = createCloseRequests();

  return (
    <section>
      <CloseRequests label="Profile" count={count()} />
      <Ariakit.HovercardProvider>
        <Ariakit.HovercardAnchor href="#profile">
          @ariakit
        </Ariakit.HovercardAnchor>
        <Ariakit.Hovercard onClose={onClose} style={popupStyle}>
          <Ariakit.HovercardHeading>Ariakit profile</Ariakit.HovercardHeading>
          <p>Toolkit for building accessible web apps.</p>
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
    </section>
  );
}

function BoldTooltip() {
  const [count, onClose] = createCloseRequests();

  return (
    <section>
      <CloseRequests label="Bold" count={count()} />
      <Ariakit.TooltipProvider>
        <Ariakit.TooltipAnchor<"button">
          render={(props) => (
            <Ariakit.Button {...props} disabled={!!props.disabled} />
          )}
        >
          Bold
        </Ariakit.TooltipAnchor>
        <Ariakit.Tooltip onClose={onClose} style={popupStyle}>
          Make the text bold
        </Ariakit.Tooltip>
      </Ariakit.TooltipProvider>
    </section>
  );
}

function FruitComboboxSelect() {
  const [count, onClose] = createCloseRequests();

  return (
    <section>
      <CloseRequests label="Fruit" count={count()} />
      <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
        <Ariakit.ComboboxSelectLabel>Fruit</Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover onClose={onClose} style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

function FruitSelect() {
  const [count, onClose] = createCloseRequests();

  return (
    <section>
      <CloseRequests label="Dessert" count={count()} />
      <Ariakit.SelectProvider defaultValue="Apple">
        <Ariakit.SelectLabel>Dessert</Ariakit.SelectLabel>
        <Ariakit.Select />
        <Ariakit.SelectPopover onClose={onClose} style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.SelectItem value={value} />
          ))}
        </Ariakit.SelectPopover>
      </Ariakit.SelectProvider>
    </section>
  );
}

function FruitCombobox() {
  const [count, onClose] = createCloseRequests();

  return (
    <section>
      <CloseRequests label="Snack" count={count()} />
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Snack</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover onClose={onClose} style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

function SearchableFruitComboboxSelect() {
  const [count, onClose] = createCloseRequests();

  return (
    <section>
      <CloseRequests label="Smoothie" count={count()} />
      <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
        <Ariakit.ComboboxSelectLabel>Smoothie</Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover onClose={onClose} style={popupStyle}>
          <Ariakit.ComboboxInput aria-label="Search fruits" />
          <Ariakit.ComboboxList>
            {fruits.map((value) => (
              <Ariakit.ComboboxItem value={value} />
            ))}
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

function BlockMenuCombobox() {
  const [count, onClose] = createCloseRequests();

  return (
    <section>
      <CloseRequests label="Add block" count={count()} />
      <Ariakit.ComboboxProvider>
        <Ariakit.MenuProvider>
          <Ariakit.MenuButton>Add block</Ariakit.MenuButton>
          <Ariakit.Menu onClose={onClose} style={popupStyle}>
            <Ariakit.Combobox autoSelect aria-label="Search blocks" />
            <Ariakit.ComboboxList>
              {blocks.map((value) => (
                <Ariakit.ComboboxItem
                  value={value}
                  focusOnHover
                  setValueOnClick={false}
                />
              ))}
            </Ariakit.ComboboxList>
          </Ariakit.Menu>
        </Ariakit.MenuProvider>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The popovers here close normally, so one Escape must close only the topmost
// popover and keep the dialog open.
function OrderDialog() {
  return (
    <Ariakit.DialogProvider>
      <Ariakit.DialogDisclosure>Open order</Ariakit.DialogDisclosure>
      <Ariakit.Dialog style={dialogStyle}>
        <Ariakit.DialogHeading>Order</Ariakit.DialogHeading>
        <Ariakit.ComboboxProvider>
          <Ariakit.ComboboxLabel>Topping</Ariakit.ComboboxLabel>
          <Ariakit.Combobox />
          <Ariakit.ComboboxPopover style={popupStyle}>
            {fruits.map((value) => (
              <Ariakit.ComboboxItem value={value} />
            ))}
          </Ariakit.ComboboxPopover>
        </Ariakit.ComboboxProvider>
        <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
          <Ariakit.ComboboxSelectLabel>Side</Ariakit.ComboboxSelectLabel>
          <Ariakit.ComboboxSelect />
          <Ariakit.ComboboxPopover style={popupStyle}>
            {fruits.map((value) => (
              <Ariakit.ComboboxItem value={value} />
            ))}
          </Ariakit.ComboboxPopover>
        </Ariakit.ComboboxProvider>
      </Ariakit.Dialog>
    </Ariakit.DialogProvider>
  );
}

// Neither popup here is an ancestor of the other one, and the listbox stays in
// the DOM while it's hidden. One Escape must close only the popup that opened
// last.
function NoticeDialog() {
  const [open, setOpen] = createSignal(false);

  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open notice</Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Notice</Ariakit.DialogHeading>
        <p>Drinks are served after 5pm.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Drink</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The tooltip and the listbox can open in either order, and both stay in the
// DOM while they're hidden. One Escape must close only the popup that opened
// last.
function GarnishTooltipCombobox() {
  return (
    <section>
      <Ariakit.TooltipProvider>
        <Ariakit.ComboboxProvider>
          <Ariakit.ComboboxLabel>Garnish</Ariakit.ComboboxLabel>
          <Ariakit.TooltipAnchor<"input">
            render={(props) => (
              <Ariakit.Combobox {...props} disabled={!!props.disabled} />
            )}
          />
          <Ariakit.Tooltip style={popupStyle}>Search garnishes</Ariakit.Tooltip>
          <Ariakit.ComboboxPopover style={popupStyle}>
            {fruits.map((value) => (
              <Ariakit.ComboboxItem value={value} />
            ))}
          </Ariakit.ComboboxPopover>
        </Ariakit.ComboboxProvider>
      </Ariakit.TooltipProvider>
    </section>
  );
}

// The dialog mounts when it opens, and the popover inside it is open from the
// start. Both open in the same render, where the effects of the popover run
// first. One Escape must still close only the popover.
function WelcomeDialog() {
  const [open, setOpen] = createSignal(false);

  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open welcome
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        unmountOnHide
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Welcome</Ariakit.DialogHeading>
        <Ariakit.PopoverProvider defaultOpen>
          <Ariakit.PopoverDisclosure>Tips</Ariakit.PopoverDisclosure>
          <Ariakit.Popover autoFocusOnShow={false} style={popupStyle}>
            <Ariakit.PopoverHeading>Tips</Ariakit.PopoverHeading>
            <p>Press Escape to close this popup.</p>
          </Ariakit.Popover>
        </Ariakit.PopoverProvider>
      </Ariakit.Dialog>
    </section>
  );
}

// The listbox renders another element when no item matches the value, so its
// element changes while it's open. One Escape must still close only the
// listbox.
function ReminderDialog() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  const matches = () =>
    fruits.filter((fruit) =>
      fruit.toLowerCase().includes(value().toLowerCase()),
    );

  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open reminder
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Reminder</Ariakit.DialogHeading>
        <p>Sauces are made to order.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Sauce</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover<"section">
          render={
            matches().length ? undefined : (props) => <section {...props} />
          }
          style={popupStyle}
        >
          {matches().map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
          {!matches().length && <div>No results</div>}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The offer renders another element when the field has a value, so its element
// changes while both popups are open. The listbox opened last, so one Escape
// must still close only the listbox.
function OfferDialog() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open offer</Ariakit.Button>
      <Ariakit.Dialog<"section">
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        hideOnInteractOutside={false}
        render={value() ? (props) => <section {...props} /> : undefined}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Offer</Ariakit.DialogHeading>
        <p>Spreads are half price today.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Spread</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The recipe renders another element when the field has a value, so its element
// changes while the popover is open. The send button appears with the value,
// after the popover opened, so clicking it must not count as an interaction
// outside the popover.
function RecipeDialog() {
  const [open, setOpen] = createSignal(false);
  const [comment, setComment] = createSignal("");

  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open recipe</Ariakit.Button>
      <Ariakit.Dialog<"section">
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        hideOnInteractOutside={false}
        render={comment() ? (props) => <section {...props} /> : undefined}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Recipe</Ariakit.DialogHeading>
        <p>Serves four.</p>
      </Ariakit.Dialog>
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Add comment</Ariakit.PopoverDisclosure>
        <Ariakit.Popover style={popupStyle}>
          <Ariakit.PopoverHeading>Comments</Ariakit.PopoverHeading>
          <input
            aria-label="Comment text"
            value={comment()}
            onInput={(event) => setComment(event.currentTarget.value)}
          />
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      {comment() && <Ariakit.Button>Send comment</Ariakit.Button>}
    </section>
  );
}

// The banner moves to another region and gets another id when the field has a
// value, so its portal node and its id change while both popups are open. The
// banner must keep its place in the open order, so one Escape must still close
// only the listbox.
function BannerDialog() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");
  const [emptyRegion, setEmptyRegion] = createSignal<HTMLElement | null>(null);
  const [filledRegion, setFilledRegion] = createSignal<HTMLElement | null>(
    null,
  );

  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open banner</Ariakit.Button>
      <div ref={setEmptyRegion} />
      <div ref={setFilledRegion} />
      <Ariakit.Dialog
        id={value() ? "banner-filled" : "banner-empty"}
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        portal
        portalElement={value() ? filledRegion() : emptyRegion()}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Banner</Ariakit.DialogHeading>
        <p>Dips are free today.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Dip</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The coupon renders in a portal when the field has a value, so it moves out of
// the counter to a new portal node while both popups are open. The coupon must
// keep its place in the open order, and the listbox must mark the new portal
// node, so one Escape must still close only the listbox.
function CouponDialog() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Jam counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open coupon</Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        portal={!!value()}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Coupon</Ariakit.DialogHeading>
        <p>Jams are two for one today.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Jam</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The voucher renders in a slot of the counter when the field is empty, and in
// the default portal when the field has a value. Its portal stays on, so the
// voucher keeps its place in the open order, but its portal node is new. The
// listbox must mark the new portal node, so one Escape must still close only
// the listbox.
function VoucherDialog() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");
  const [slot, setSlot] = createSignal<HTMLElement | null>(null);

  return (
    <section aria-label="Syrup counter">
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open voucher
      </Ariakit.Button>
      <div ref={setSlot} />
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        portal
        portalElement={value() ? null : slot()}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Voucher</Ariakit.DialogHeading>
        <p>Syrups are free with pancakes.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Syrup</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The ticket renders in a portal when the field in the settings has a value, so
// it moves out of the counter to a new portal node while both dialogs are open.
// The settings are modal, so they must disable the new portal node too, and one
// Escape must still close only the settings.
function TicketDialog() {
  const [open, setOpen] = createSignal(false);
  const [settingsOpen, setSettingsOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Honey counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open ticket</Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        portal={!!value()}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Ticket</Ariakit.DialogHeading>
        <p>Honey is sold by the jar.</p>
      </Ariakit.Dialog>
      <Ariakit.Button onClick={() => setSettingsOpen(true)}>
        Open settings
      </Ariakit.Button>
      <Ariakit.Dialog
        open={settingsOpen()}
        onClose={() => setSettingsOpen(false)}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Settings</Ariakit.DialogHeading>
        <label>
          Honey
          <input
            value={value()}
            onInput={(event) => setValue(event.currentTarget.value)}
          />
        </label>
      </Ariakit.Dialog>
    </section>
  );
}

// The tip renders in a portal while the field is empty, so it moves out of the
// portal to the counter while both popups are open. A popover renders its
// element in a wrapper, and the wrapper in the counter is new. The listbox must
// mark the tip in that wrapper, so one Escape must still close only the
// listbox.
function TipPopover() {
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Tea counter">
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Open tip</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          portal={!value()}
          hideOnInteractOutside={false}
          style={popupStyle}
        >
          <Ariakit.PopoverHeading>Tip</Ariakit.PopoverHeading>
          <p>Teas steep for three minutes.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Tea</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The menu renders in a portal while the field is empty, so it moves out of the
// portal to the counter while both popups are open. A menu renders its element
// in a wrapper, like a popover. The listbox must mark the menu in the new
// wrapper, so one Escape must still close only the listbox.
function ExtrasMenu() {
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Juice counter">
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Extras</Ariakit.MenuButton>
        <Ariakit.Menu
          portal={!value()}
          hideOnInteractOutside={false}
          style={popupStyle}
        >
          <Ariakit.MenuItem>Ice</Ariakit.MenuItem>
          <Ariakit.MenuItem>Mint</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Juice</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The receipt renders in a portal while the field in the preferences is empty,
// so it moves out of the portal to the counter while both popups are open. The
// preferences are modal and render in the counter too, so the new wrapper of
// the receipt is next to them. They must disable the receipt in that wrapper,
// and one Escape must still close only the preferences.
function ReceiptPopover() {
  const [preferencesOpen, setPreferencesOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Cider counter">
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Open receipt</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          portal={!value()}
          hideOnInteractOutside={false}
          style={popupStyle}
        >
          <Ariakit.PopoverHeading>Receipt</Ariakit.PopoverHeading>
          <p>Cider is sold by the bottle.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <Ariakit.Button onClick={() => setPreferencesOpen(true)}>
        Open preferences
      </Ariakit.Button>
      <Ariakit.Dialog
        open={preferencesOpen()}
        onClose={() => setPreferencesOpen(false)}
        portal={false}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Preferences</Ariakit.DialogHeading>
        <label>
          Cider
          <input
            value={value()}
            onInput={(event) => setValue(event.currentTarget.value)}
          />
        </label>
      </Ariakit.Dialog>
    </section>
  );
}

// The flyer has a backdrop and renders in a portal while the field is empty, so
// it moves out of the portal to the counter while both popups are open. A
// dialog renders its backdrop next to its element, and the backdrop in the
// counter is new. The listbox must mark that backdrop too, so a click on it
// must close both popups.
function FlyerDialog() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Milk counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open flyer</Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        portal={!value()}
        backdrop
        hideOnInteractOutside={isBackdropEvent}
        style={noteStyle}
      >
        <Ariakit.DialogHeading>Flyer</Ariakit.DialogHeading>
        <p>Milk is delivered every morning.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Milk</Ariakit.ComboboxLabel>
        <Ariakit.Combobox style={raisedStyle} />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The leaflet is a popover with a backdrop, and it renders in a portal while
// the field is empty, so it moves out of the portal to the counter while both
// popups are open. A popover renders its backdrop next to its wrapper, and the
// backdrop in the counter is new. The listbox must mark that backdrop too, so a
// click on it must close both popups.
function LeafletPopover() {
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Butter counter">
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Open leaflet</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          portal={!value()}
          backdrop
          hideOnInteractOutside={isBackdropEvent}
          style={popupStyle}
        >
          <Ariakit.PopoverHeading>Leaflet</Ariakit.PopoverHeading>
          <p>Butter is churned on site.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Butter</Ariakit.ComboboxLabel>
        <Ariakit.Combobox style={raisedStyle} />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The poster has a backdrop and renders in a portal while the field in the
// options is empty, so it moves out of the portal to the counter while both
// popups are open. The options are modal and render in the counter too, so the
// new backdrop of the poster is next to them. They have no backdrop, so the
// pointer can reach the backdrop of the poster. The options must disable that
// backdrop too, so a click on it must not close the poster.
function PosterDialog() {
  const [open, setOpen] = createSignal(false);
  const [optionsOpen, setOptionsOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Cream counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open poster</Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        portal={!value()}
        backdrop
        hideOnInteractOutside={isBackdropEvent}
        style={noteStyle}
      >
        <Ariakit.DialogHeading>Poster</Ariakit.DialogHeading>
        <p>Cream is whipped to order.</p>
      </Ariakit.Dialog>
      <Ariakit.Button onClick={() => setOptionsOpen(true)} style={raisedStyle}>
        Open options
      </Ariakit.Button>
      <Ariakit.Dialog
        open={optionsOpen()}
        onClose={() => setOptionsOpen(false)}
        portal={false}
        backdrop={false}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Options</Ariakit.DialogHeading>
        <label>
          Cream
          <input
            value={value()}
            onInput={(event) => setValue(event.currentTarget.value)}
          />
        </label>
      </Ariakit.Dialog>
    </section>
  );
}

// The sign gets its backdrop when the field has a value, so the backdrop is new
// while both popups are open. A dialog renders its backdrop next to its
// element, and that element stays the same. The listbox must mark the new
// backdrop too, so a click on it must close both popups.
function SignDialog() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Yogurt counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open sign</Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        backdrop={!!value()}
        hideOnInteractOutside={isBackdropEvent}
        style={noteStyle}
      >
        <Ariakit.DialogHeading>Sign</Ariakit.DialogHeading>
        <p>Yogurt is strained overnight.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Yogurt</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The badge is a popover that gets its backdrop when the field has a value, so
// the backdrop is new while both popups are open. A popover renders its
// backdrop next to its wrapper, and that wrapper stays the same. The listbox
// must mark the new backdrop too, so a click on it must close both popups.
function BadgePopover() {
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Kefir counter">
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Open badge</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          backdrop={!!value()}
          hideOnInteractOutside={isBackdropEvent}
          style={popupStyle}
        >
          <Ariakit.PopoverHeading>Badge</Ariakit.PopoverHeading>
          <p>Kefir is poured cold.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Kefir</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The placard gets its backdrop when the field in the choices has a value, so
// the backdrop is new while both popups are open. The choices are modal and
// render in the counter too, so the new backdrop of the placard is next to
// them. They have no backdrop, so the pointer can reach the backdrop of the
// placard. The choices must disable that backdrop too, so a click on it must
// not close the placard.
function PlacardDialog() {
  const [open, setOpen] = createSignal(false);
  const [choicesOpen, setChoicesOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Custard counter">
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open placard
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        backdrop={!!value()}
        hideOnInteractOutside={isBackdropEvent}
        style={noteStyle}
      >
        <Ariakit.DialogHeading>Placard</Ariakit.DialogHeading>
        <p>Custard is baked at noon.</p>
      </Ariakit.Dialog>
      <Ariakit.Button onClick={() => setChoicesOpen(true)}>
        Open choices
      </Ariakit.Button>
      <Ariakit.Dialog
        open={choicesOpen()}
        onClose={() => setChoicesOpen(false)}
        portal={false}
        backdrop={false}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Choices</Ariakit.DialogHeading>
        <label>
          Custard
          <input
            value={value()}
            onInput={(event) => setValue(event.currentTarget.value)}
          />
        </label>
      </Ariakit.Dialog>
    </section>
  );
}

// The pennant has a z-index, and a dialog gives the same one to its backdrop.
const pennantStyle = {
  ...noteStyle,
  "z-index": 1,
} as const;

// The listbox that uses this style stays above the backdrop of the pennant.
const raisedPopupStyle = {
  ...popupStyle,
  "z-index": 1,
};

// The backdrop that the pennant has while the field has a value. It's the only
// backdrop in the counter that has a color.
function DimBackdrop(props: JSX.IntrinsicElements["div"]) {
  const style = () => (typeof props.style === "object" ? props.style : {});

  return (
    <section
      {...(props as JSX.IntrinsicElements["section"])}
      style={{ ...style(), "background-color": "rgba(0, 0, 0, 0.1)" }}
    />
  );
}

// The pennant has a clear backdrop while the field is empty and a dim one of
// another element type while the field has a value, so Solid replaces the
// backdrop element while the pennant is open. The new backdrop must get the
// z-index of the pennant. The pennant must mark its new backdrop, so a click on
// it must close the pennant. The listbox must mark it too, so the same click
// must also close the listbox when it's open.
function PennantDialog() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");

  return (
    <section aria-label="Ghee counter">
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open pennant
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        backdrop={value() ? DimBackdrop : true}
        hideOnInteractOutside={isBackdropEvent}
        style={pennantStyle}
      >
        <Ariakit.DialogHeading>Pennant</Ariakit.DialogHeading>
        <p>Ghee is clarified on site.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value()} setValue={setValue}>
        <Ariakit.ComboboxLabel>Ghee</Ariakit.ComboboxLabel>
        <Ariakit.Combobox style={raisedStyle} />
        <Ariakit.ComboboxPopover style={raisedPopupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

interface InvoiceDialogProps {
  name: string;
  noteName: string;
  field: string;
  // Where the invoice goes when the field gets a value: out of its portal to
  // the counter, out of the counter to a portal, or out of a slot of the
  // counter to the default portal node, with its portal always on.
  move: "outOfPortal" | "toPortal" | "toPortalNode";
  // Without a portal, the note renders in the counter, next to the invoice.
  notePortal?: boolean;
  // The note renders inside the invoice, so it's a nested dialog, and Solid
  // mounts it again when the invoice moves. The portal node that the note was
  // in goes away with the one of the invoice, and the note must not keep a
  // snapshot from there, or it wouldn't disable the invoice.
  noteNested?: boolean;
}

// The invoice is modal, and its portal changes when the field in the note has a
// value, so it moves while both dialogs are open. The note is modal too, and it
// mounts when it opens, outside the tree of the invoice, so the invoice doesn't
// disable it. The invoice must not disable the note after it moves either, and
// it must still disable the counter.
function InvoiceDialog({
  name,
  noteName,
  field,
  move,
  notePortal = true,
  noteNested = false,
}: InvoiceDialogProps) {
  const [open, setOpen] = createSignal(false);
  const [noteOpen, setNoteOpen] = createSignal(false);
  const [value, setValue] = createSignal("");
  const [jars, setJars] = createSignal(0);
  const [slot, setSlot] = createSignal<HTMLElement | null>(null);
  const moved = () => !!value();
  const portal = () =>
    move === "toPortalNode" || (move === "toPortal" ? moved() : !moved());

  const Note = () => (
    <Show when={noteOpen()}>
      <Ariakit.Dialog
        open
        onClose={() => setNoteOpen(false)}
        portal={notePortal}
        backdrop={false}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>{noteName}</Ariakit.DialogHeading>
        <label>
          {field}
          <input
            value={value()}
            onInput={(event) => setValue(event.currentTarget.value)}
          />
        </label>
        <Ariakit.Button onClick={() => setJars((jars) => jars + 1)}>
          {`Add ${field.toLowerCase()}`}
        </Ariakit.Button>
        <p>{`${field} jars: ${jars()}`}</p>
      </Ariakit.Dialog>
    </Show>
  );

  return (
    <section aria-label={`${field} counter`}>
      <Ariakit.Button onClick={() => setOpen(true)}>
        {`Open ${name.toLowerCase()}`}
      </Ariakit.Button>
      {move === "toPortalNode" && <div ref={setSlot} />}
      <Ariakit.Dialog
        open={open()}
        onClose={() => setOpen(false)}
        portal={portal()}
        portalElement={move === "toPortalNode" && !moved() ? slot() : null}
        // The element of the invoice is new after it moves, and focus is in the
        // note, so the invoice would hide on the next focus move in the note.
        // https://github.com/ariakit/ariakit/issues/7778
        hideOnInteractOutside={false}
        style={noteStyle}
      >
        <Ariakit.DialogHeading>{name}</Ariakit.DialogHeading>
        <Ariakit.Button onClick={() => setNoteOpen(true)}>
          {`Open ${noteName.toLowerCase()}`}
        </Ariakit.Button>
        {noteNested && <Note />}
      </Ariakit.Dialog>
      {!noteNested && <Note />}
    </section>
  );
}

// The label is modal and renders in a shadow root. Its button changes its
// portal, so the label moves between the shadow root and the default portal
// node in the document while it's open. A snapshot has only elements of the
// root that the label was in, so the label must take a new one after it moves
// to another root, and it must still disable the elements around it.
function ShadowLabelDialog() {
  const [open, setOpen] = createSignal(false);
  const [portal, setPortal] = createSignal(false);

  return (
    <section aria-label="Rice counter">
      <ShadowRoot name="label">
        <Ariakit.Button onClick={() => setOpen(true)}>
          Open label
        </Ariakit.Button>
        <Ariakit.Dialog
          open={open()}
          onClose={() => setOpen(false)}
          portal={portal()}
          style={noteStyle}
        >
          <Ariakit.DialogHeading>Label</Ariakit.DialogHeading>
          <Ariakit.Button onClick={() => setPortal((portal) => !portal)}>
            Move label
          </Ariakit.Button>
        </Ariakit.Dialog>
      </ShadowRoot>
    </section>
  );
}

interface ShadowRootProps {
  name: string;
  children: JSX.Element;
}

// Renders its children in a shadow root. The container is created when the host
// mounts, so the children render after that.
function ShadowRoot(props: ShadowRootProps) {
  const [root, setRoot] = createSignal<ShadowRoot | null>(null);

  const setHost = (host: HTMLDivElement) => {
    setRoot(host.attachShadow({ mode: "open" }));
  };

  return (
    <>
      <div ref={setHost} data-shadow-host={props.name} />
      <Show when={root()} keyed>
        {(mount) => <Portal mount={mount}>{props.children}</Portal>}
      </Show>
    </>
  );
}

// The dialog in the shadow root has the same id as the one in the document,
// which is allowed because ids are unique only in their root. The popups in the
// document don't mark it, so one Escape must still close only the listbox, and
// the next one must close only the dialog in the document.
function MemoDialog() {
  const [open, setOpen] = createSignal(false);

  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open memo</Ariakit.Button>
      <Ariakit.Dialog
        id="memo"
        open={open()}
        onClose={() => setOpen(false)}
        modal={false}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Memo</Ariakit.DialogHeading>
        <p>Cheese is served after 5pm.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Cheese</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <ShadowRoot name="memo">
        <Ariakit.DialogProvider>
          <Ariakit.DialogDisclosure>Open shadow memo</Ariakit.DialogDisclosure>
          <Ariakit.Dialog
            id="memo"
            modal={false}
            hideOnEscape={false}
            hideOnInteractOutside={false}
            style={popupStyle}
          >
            <Ariakit.DialogHeading>Shadow memo</Ariakit.DialogHeading>
            <p>Escape is disabled in this dialog.</p>
          </Ariakit.Dialog>
        </Ariakit.DialogProvider>
      </ShadowRoot>
    </section>
  );
}

// The popover renders in the document, but its disclosure is in the shadow
// root, so the popover marks the dialog around the disclosure from another
// root. One Escape must close only the popover.
function ShadowOrderDialog() {
  return (
    <section>
      <ShadowRoot name="order">
        <Ariakit.DialogProvider>
          <Ariakit.DialogDisclosure>Open shadow order</Ariakit.DialogDisclosure>
          <Ariakit.Dialog modal={false} style={dialogStyle}>
            <Ariakit.DialogHeading>Shadow order</Ariakit.DialogHeading>
            <Ariakit.PopoverProvider>
              <Ariakit.PopoverDisclosure>Crust</Ariakit.PopoverDisclosure>
              <Ariakit.Popover portal style={popupStyle}>
                <Ariakit.PopoverHeading>Crust</Ariakit.PopoverHeading>
                <p>Thin or thick.</p>
              </Ariakit.Popover>
            </Ariakit.PopoverProvider>
          </Ariakit.Dialog>
        </Ariakit.DialogProvider>
      </ShadowRoot>
    </section>
  );
}

export default function Example() {
  return (
    <div style={{ display: "grid", gap: "24px", "justify-items": "start" }}>
      <ActionsMenu />
      <ProfileHovercard />
      <BoldTooltip />
      <FruitComboboxSelect />
      <FruitSelect />
      <FruitCombobox />
      <SearchableFruitComboboxSelect />
      <BlockMenuCombobox />
      <OrderDialog />
      <NoticeDialog />
      <GarnishTooltipCombobox />
      <WelcomeDialog />
      <ReminderDialog />
      <OfferDialog />
      <RecipeDialog />
      <BannerDialog />
      <CouponDialog />
      <VoucherDialog />
      <TicketDialog />
      <TipPopover />
      <ExtrasMenu />
      <ReceiptPopover />
      <FlyerDialog />
      <LeafletPopover />
      <PosterDialog />
      <SignDialog />
      <BadgePopover />
      <PlacardDialog />
      <PennantDialog />
      <InvoiceDialog
        name="Invoice"
        noteName="Discount"
        field="Sugar"
        move="outOfPortal"
      />
      <InvoiceDialog
        name="Bill"
        noteName="Refund"
        field="Salt"
        move="toPortal"
      />
      <InvoiceDialog
        name="Quote"
        noteName="Deposit"
        field="Pepper"
        move="toPortal"
        notePortal={false}
      />
      <InvoiceDialog
        name="Estimate"
        noteName="Rebate"
        field="Flour"
        move="toPortalNode"
      />
      <InvoiceDialog
        name="Ledger"
        noteName="Entry"
        field="Cocoa"
        move="outOfPortal"
        noteNested
      />
      <ShadowLabelDialog />
      <MemoDialog />
      <ShadowOrderDialog />
    </div>
  );
}
