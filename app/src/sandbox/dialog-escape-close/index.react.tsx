import * as Ariakit from "@ariakit/react";
import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactElement, ReactNode } from "react";
import { createPortal } from "react-dom";

const fruits = ["Apple", "Banana", "Orange"];
const blocks = ["Paragraph", "Heading", "List"];
const vegetables = ["Carrot", "Onion", "Potato"];
const teammates = ["Ana", "Bruno", "Carla"];

const popupStyle = {
  background: "white",
  border: "1px solid gray",
  padding: 8,
};

const dialogStyle = {
  ...popupStyle,
  position: "fixed",
  top: 24,
  left: 24,
} as const;

// The popups that use this style have a backdrop and stay above it.
const noteStyle = {
  ...popupStyle,
  position: "fixed",
  right: 24,
  bottom: 24,
} as const;

// The controls that use this style stay above the backdrop of a popup, so the
// pointer can reach them while that popup is open.
const raisedStyle = {
  position: "relative",
  zIndex: 1,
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
function useCloseRequests() {
  const [count, setCount] = useState(0);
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

function CloseRequests({ label, count }: CloseRequestsProps) {
  return <p>{`${label} close requests: ${count}`}</p>;
}

function ActionsMenu() {
  const [count, onClose] = useCloseRequests();
  return (
    <section>
      <CloseRequests label="Actions" count={count} />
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
  const [count, onClose] = useCloseRequests();
  return (
    <section>
      <CloseRequests label="Profile" count={count} />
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
  const [count, onClose] = useCloseRequests();
  return (
    <section>
      <CloseRequests label="Bold" count={count} />
      <Ariakit.TooltipProvider>
        <Ariakit.TooltipAnchor render={<Ariakit.Button />}>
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
  const [count, onClose] = useCloseRequests();
  return (
    <section>
      <CloseRequests label="Fruit" count={count} />
      <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
        <Ariakit.ComboboxSelectLabel>Fruit</Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover onClose={onClose} style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

function FruitSelect() {
  const [count, onClose] = useCloseRequests();
  return (
    <section>
      <CloseRequests label="Dessert" count={count} />
      <Ariakit.SelectProvider defaultValue="Apple">
        <Ariakit.SelectLabel>Dessert</Ariakit.SelectLabel>
        <Ariakit.Select />
        <Ariakit.SelectPopover onClose={onClose} style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.SelectItem key={value} value={value} />
          ))}
        </Ariakit.SelectPopover>
      </Ariakit.SelectProvider>
    </section>
  );
}

function FruitCombobox() {
  const [count, onClose] = useCloseRequests();
  return (
    <section>
      <CloseRequests label="Snack" count={count} />
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Snack</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover onClose={onClose} style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

function SearchableFruitComboboxSelect() {
  const [count, onClose] = useCloseRequests();
  return (
    <section>
      <CloseRequests label="Smoothie" count={count} />
      <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
        <Ariakit.ComboboxSelectLabel>Smoothie</Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover onClose={onClose} style={popupStyle}>
          <Ariakit.ComboboxInput aria-label="Search fruits" />
          <Ariakit.ComboboxList>
            {fruits.map((value) => (
              <Ariakit.ComboboxItem key={value} value={value} />
            ))}
          </Ariakit.ComboboxList>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

function BlockMenuCombobox() {
  const [count, onClose] = useCloseRequests();
  return (
    <section>
      <CloseRequests label="Add block" count={count} />
      <Ariakit.ComboboxProvider>
        <Ariakit.MenuProvider>
          <Ariakit.MenuButton>Add block</Ariakit.MenuButton>
          <Ariakit.Menu onClose={onClose} style={popupStyle}>
            <Ariakit.Combobox autoSelect aria-label="Search blocks" />
            <Ariakit.ComboboxList>
              {blocks.map((value) => (
                <Ariakit.ComboboxItem
                  key={value}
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

// The popups that use this hook have a search input. Their `setOpen` counts the
// close requests. The first Escape clears the search and keeps the popup open,
// and the next one closes the popup.
function useSearchablePopup() {
  const [open, setOpenState] = useState(false);
  const [search, setSearch] = useState("");
  const [count, setCount] = useState(0);
  const setOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      setOpenState(true);
      return;
    }
    setCount((count) => count + 1);
    if (search) {
      setSearch("");
      return;
    }
    setOpenState(false);
  };
  return { open, setOpen, search, setSearch, count };
}

function VegetablesMenu() {
  const { open, setOpen, search, setSearch, count } = useSearchablePopup();
  const items = vegetables.filter((value) =>
    value.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section>
      <CloseRequests label="Vegetables" count={count} />
      <Ariakit.MenuProvider open={open} setOpen={setOpen}>
        <Ariakit.MenuButton>Vegetables</Ariakit.MenuButton>
        <Ariakit.Menu style={popupStyle}>
          <input
            aria-label="Search vegetables"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {items.map((value) => (
            <Ariakit.MenuItem key={value}>{value}</Ariakit.MenuItem>
          ))}
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </section>
  );
}

function TeamHovercard() {
  const { open, setOpen, search, setSearch, count } = useSearchablePopup();
  const items = teammates.filter((value) =>
    value.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <section>
      <CloseRequests label="Team" count={count} />
      <Ariakit.HovercardProvider open={open} setOpen={setOpen}>
        <Ariakit.HovercardAnchor href="#team">Team</Ariakit.HovercardAnchor>
        <Ariakit.Hovercard style={popupStyle}>
          <Ariakit.HovercardHeading>Team members</Ariakit.HovercardHeading>
          <input
            aria-label="Search team"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <ul>
            {items.map((value) => (
              <li key={value}>{value}</li>
            ))}
          </ul>
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
    </section>
  );
}

// The open state is on the popup itself.
function FruitsHovercard() {
  const { open, setOpen, search, setSearch, count } = useSearchablePopup();
  return (
    <section>
      <CloseRequests label="Fruits" count={count} />
      <Ariakit.HovercardProvider>
        <Ariakit.HovercardAnchor
          render={<Ariakit.Button />}
          onClick={() => setOpen(true)}
        >
          Fruits
        </Ariakit.HovercardAnchor>
        <Ariakit.Hovercard
          open={open}
          onClose={() => setOpen(false)}
          style={popupStyle}
        >
          <Ariakit.HovercardHeading>All fruits</Ariakit.HovercardHeading>
          <input
            aria-label="Search fruits"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
    </section>
  );
}

// The hovercard has a menu whose item closes both, and the anchor has an
// onFocus callback that doesn't show the hovercard.
function HerbsHovercard() {
  const { open, setOpen, search, setSearch, count } = useSearchablePopup();
  const [visits, setVisits] = useState(0);
  const hovercard = Ariakit.useHovercardStore({ open, setOpen });
  return (
    <section>
      <CloseRequests label="Herbs" count={count} />
      <p>{`Herbs visits: ${visits}`}</p>
      <Ariakit.HovercardAnchor
        store={hovercard}
        render={<Ariakit.Button />}
        onClick={() => hovercard.show()}
        onFocus={() => setVisits((visits) => visits + 1)}
      >
        Herbs
      </Ariakit.HovercardAnchor>
      <Ariakit.Hovercard store={hovercard} style={popupStyle}>
        <Ariakit.HovercardHeading>All herbs</Ariakit.HovercardHeading>
        <input
          aria-label="Search herbs"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Ariakit.MenuProvider>
          <Ariakit.MenuButton>Herb actions</Ariakit.MenuButton>
          <Ariakit.Menu portal style={popupStyle}>
            <Ariakit.MenuItem onClick={() => hovercard.hide()}>
              Close herbs
            </Ariakit.MenuItem>
          </Ariakit.Menu>
        </Ariakit.MenuProvider>
      </Ariakit.Hovercard>
    </section>
  );
}

// The hovercard can't close without the initials. When `setOpen` refuses the
// close, the store is closed for a moment, so the hovercard can unmount and
// mount again.
function TermsHovercard() {
  const [open, setOpen] = useState(false);
  const [initials, setInitials] = useState("");
  const [hint, setHint] = useState("");
  return (
    <section>
      <Ariakit.HovercardProvider
        open={open}
        setOpen={(nextOpen) => {
          startTransition(() => {
            if (!nextOpen && !initials) {
              setHint("Add your initials first");
              return;
            }
            setOpen(nextOpen);
          });
        }}
      >
        <Ariakit.HovercardAnchor
          render={<Ariakit.Button />}
          onClick={() => setOpen(true)}
        >
          Terms
        </Ariakit.HovercardAnchor>
        <Ariakit.Hovercard unmountOnHide style={popupStyle}>
          <Ariakit.HovercardHeading>Accept the terms</Ariakit.HovercardHeading>
          <input
            autoFocus
            aria-label="Initials"
            value={initials}
            onChange={(event) => setInitials(event.target.value)}
          />
          <p>{hint}</p>
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
    </section>
  );
}

function SortMenu() {
  return (
    <section>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Sort</Ariakit.MenuButton>
        <Ariakit.Menu style={popupStyle}>
          <Ariakit.MenuItem>Newest</Ariakit.MenuItem>
          <Ariakit.MenuItem>Oldest</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </section>
  );
}

interface FocusHovercardProps {
  name: string;
  /** The callback that shows the hovercard. */
  showOn: "onFocus" | "onFocusVisible" | "onFocus of the rendered element";
  /** The element that the anchor renders. */
  anchor?: ReactElement;
  /** Whether the app changes the open state some time after the request. */
  delayed?: boolean;
  /** Whether the app keeps the hovercard open on the first close request. */
  pinned?: boolean;
  /** Whether the app also counts how often the anchor gets focus. */
  counted?: boolean;
}

// The anchor shows the hovercard when it gets focus, but not when focus returns
// to it, so Escape must keep the hovercard closed.
function FocusHovercard({
  name,
  showOn,
  anchor = <Ariakit.Button />,
  delayed = false,
  pinned: initialPinned = false,
  counted = false,
}: FocusHovercardProps) {
  const [visits, setVisits] = useState(0);
  const [open, setOpenState] = useState(false);
  const [pinned, setPinned] = useState(initialPinned);
  const setOpen = (nextOpen: boolean) => {
    if (!nextOpen && pinned) {
      setPinned(false);
      return;
    }
    if (delayed) {
      startTransition(() => setOpenState(nextOpen));
    } else {
      setOpenState(nextOpen);
    }
  };
  const show = () => setOpen(true);
  const count = () => setVisits((visits) => visits + 1);
  if (showOn === "onFocus of the rendered element") {
    anchor = <button onFocus={show} />;
  }
  return (
    <section>
      {counted && <p>{`${name} visits: ${visits}`}</p>}
      <Ariakit.HovercardProvider open={open} setOpen={setOpen}>
        <Ariakit.HovercardAnchor
          render={anchor}
          onFocus={showOn === "onFocus" ? show : counted ? count : undefined}
          onFocusVisible={showOn === "onFocusVisible" ? show : undefined}
        >
          {name}
        </Ariakit.HovercardAnchor>
        <Ariakit.Hovercard style={popupStyle}>
          <Ariakit.HovercardHeading>{`About ${name}`}</Ariakit.HovercardHeading>
          <Ariakit.Button>{`Follow ${name}`}</Ariakit.Button>
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
    </section>
  );
}

interface ProjectHovercardProps {
  title: string;
  /** Whether the app moves focus itself when the hovercard closes. */
  preventScroll?: boolean;
}

// Focus returns to a button that isn't the anchor and also shows the hovercard.
function FinalFocusHovercard({
  title,
  preventScroll = false,
}: ProjectHovercardProps) {
  const store = Ariakit.useHovercardStore();
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <section>
      <Ariakit.HovercardAnchor store={store} href="#project">
        {title}
      </Ariakit.HovercardAnchor>
      <Ariakit.Button ref={buttonRef} onFocusVisible={() => store.show()}>
        {`Show ${title}`}
      </Ariakit.Button>
      <Ariakit.Hovercard
        store={store}
        finalFocus={buttonRef}
        autoFocusOnHide={(element) => {
          if (!preventScroll) return true;
          element?.focus({ preventScroll });
          return false;
        }}
        style={popupStyle}
      >
        <Ariakit.HovercardHeading>{`About ${title}`}</Ariakit.HovercardHeading>
        <Ariakit.Button>{`Follow ${title}`}</Ariakit.Button>
      </Ariakit.Hovercard>
    </section>
  );
}

// The hovercard takes focus when it opens, so focus returns to the anchor each
// time the hovercard closes, and the anchor shows it again as a new component.
function BudgetHovercard() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  return (
    <section>
      <CloseRequests label="Budget" count={count} />
      <Ariakit.HovercardProvider
        open={open}
        setOpen={(nextOpen) => {
          setOpen(nextOpen);
          if (nextOpen) return;
          setCount((prevCount) => prevCount + 1);
        }}
      >
        <Ariakit.HovercardAnchor
          render={<Ariakit.Button />}
          onFocusVisible={() => setOpen(true)}
        >
          Budget
        </Ariakit.HovercardAnchor>
        {open && (
          <Ariakit.Hovercard autoFocusOnShow style={popupStyle}>
            <Ariakit.HovercardHeading>
              About the budget
            </Ariakit.HovercardHeading>
            <Ariakit.Button>Download budget</Ariakit.Button>
          </Ariakit.Hovercard>
        )}
      </Ariakit.HovercardProvider>
    </section>
  );
}

// The state changes later, so the field gets focus while the hovercard still
// has to close.
function TripHovercard() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const hovercard = Ariakit.useHovercardStore({
    open,
    setOpen: (nextOpen) => {
      setTimeout(() => setOpen(nextOpen), 50);
      if (nextOpen) return;
      setCount((prevCount) => prevCount + 1);
    },
  });

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return (
    <section>
      <CloseRequests label="Trip" count={count} />
      <Ariakit.HovercardAnchor
        store={hovercard}
        render={<Ariakit.Button />}
        onFocusVisible={() => hovercard.show()}
      >
        Trip
      </Ariakit.HovercardAnchor>
      <Ariakit.Hovercard store={hovercard} style={popupStyle}>
        <Ariakit.HovercardHeading>About the trip</Ariakit.HovercardHeading>
        <input ref={inputRef} aria-label="Destination" />
      </Ariakit.Hovercard>
    </section>
  );
}

// The anchor only loads the content on focus. A click opens the hovercard.
function GuestsHovercard() {
  const [loaded, setLoaded] = useState(false);
  const hovercard = Ariakit.useHovercardStore();
  return (
    <section>
      <Ariakit.HovercardAnchor
        store={hovercard}
        render={<Ariakit.Button />}
        onFocus={() => setLoaded(true)}
        onClick={() => hovercard.show()}
      >
        Guests
      </Ariakit.HovercardAnchor>
      <Ariakit.Hovercard store={hovercard} style={popupStyle}>
        <Ariakit.HovercardHeading>About the guests</Ariakit.HovercardHeading>
        <p>{loaded ? "Ana and Bea" : "Loading"}</p>
        <Ariakit.HovercardDismiss>Close guests</Ariakit.HovercardDismiss>
      </Ariakit.Hovercard>
    </section>
  );
}

// The hovercard closes and opens again when focus moves between the buttons of
// the row, because focus and blur events bubble.
function RowHovercard() {
  const [open, setOpen] = useState(false);
  return (
    <Ariakit.HovercardProvider open={open} setOpen={setOpen}>
      <table>
        <tbody>
          <Ariakit.HovercardAnchor
            focusable={false}
            render={<tr />}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
          >
            <td>
              <Ariakit.Button>Edit row</Ariakit.Button>
            </td>
            <td>
              <Ariakit.Button>Delete row</Ariakit.Button>
            </td>
          </Ariakit.HovercardAnchor>
        </tbody>
      </table>
      <Ariakit.Hovercard style={popupStyle}>
        <Ariakit.HovercardHeading>About the row</Ariakit.HovercardHeading>
      </Ariakit.Hovercard>
    </Ariakit.HovercardProvider>
  );
}

// Like the row, but the arrow keys move the focus. React then closes the
// hovercard when the next item already has focus.
function ToolbarHovercard() {
  const [open, setOpen] = useState(false);
  return (
    <Ariakit.HovercardProvider open={open} setOpen={setOpen}>
      <Ariakit.HovercardAnchor
        focusable={false}
        render={<Ariakit.Toolbar aria-label="Alignment" />}
        onBlur={() => setOpen(false)}
      >
        <Ariakit.ToolbarItem onFocus={() => setOpen(true)}>
          Align left
        </Ariakit.ToolbarItem>
        <Ariakit.ToolbarItem onFocus={() => setOpen(true)}>
          Align right
        </Ariakit.ToolbarItem>
      </Ariakit.HovercardAnchor>
      <Ariakit.Hovercard style={popupStyle}>
        <Ariakit.HovercardHeading>About the alignment</Ariakit.HovercardHeading>
      </Ariakit.Hovercard>
    </Ariakit.HovercardProvider>
  );
}

// The app opens the popup again one time after it closes.
function useReopeningPopup(schedule: (callback: () => void) => void) {
  const [open, setOpenState] = useState(false);
  const [count, setCount] = useState(0);
  const setOpen = (nextOpen: boolean) => {
    setOpenState(nextOpen);
    if (nextOpen) return;
    setCount((count) => count + 1);
    if (count) return;
    schedule(() => setOpenState(true));
  };
  return { open, setOpen, count };
}

// The button has a tooltip.
function ViewMenu() {
  const { open, setOpen, count } = useReopeningPopup(requestAnimationFrame);
  return (
    <section>
      <CloseRequests label="View" count={count} />
      <Ariakit.MenuProvider open={open} setOpen={setOpen}>
        <Ariakit.TooltipProvider>
          <Ariakit.TooltipAnchor render={<Ariakit.MenuButton />}>
            View
          </Ariakit.TooltipAnchor>
          <Ariakit.Tooltip style={popupStyle}>Change the view</Ariakit.Tooltip>
        </Ariakit.TooltipProvider>
        <Ariakit.Menu aria-label="View" style={popupStyle}>
          <Ariakit.MenuItem>List</Ariakit.MenuItem>
          <Ariakit.MenuItem>Grid</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </section>
  );
}

// The button is a menubar item.
function ZoomMenu({ virtualFocus }: { virtualFocus: boolean }) {
  const name = virtualFocus ? "Zoom" : "Window";
  const { open, setOpen, count } = useReopeningPopup(queueMicrotask);
  const menu = Ariakit.useMenuStore({ open, setOpen });
  return (
    <section>
      <CloseRequests label={name} count={count} />
      <Ariakit.Menubar virtualFocus={virtualFocus} aria-label={`${name} bar`}>
        <Ariakit.MenuItem render={<Ariakit.MenuButton store={menu} />}>
          {name}
        </Ariakit.MenuItem>
      </Ariakit.Menubar>
      <Ariakit.Menu store={menu} style={popupStyle}>
        <Ariakit.MenuItem>Smaller</Ariakit.MenuItem>
        <Ariakit.MenuItem>Larger</Ariakit.MenuItem>
      </Ariakit.Menu>
    </section>
  );
}

// The button shows the menu when it becomes focus-visible, but not when focus
// returns to it.
function InsertMenu() {
  const menu = Ariakit.useMenuStore();
  return (
    <section>
      <Ariakit.MenuButton store={menu} onFocusVisible={() => menu.show()}>
        Insert
      </Ariakit.MenuButton>
      <Ariakit.Menu store={menu} style={popupStyle}>
        <Ariakit.MenuItem>Table</Ariakit.MenuItem>
      </Ariakit.Menu>
    </section>
  );
}

// The app renders the menu only while it's open. Its item opens a dialog that
// closes when focus moves out of it.
function FileMenu() {
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  return (
    <section>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton onClick={() => setOpen(true)}>
          File
        </Ariakit.MenuButton>
        {open && (
          <Ariakit.Menu
            open={open}
            onClose={() => setOpen(false)}
            style={popupStyle}
          >
            <Ariakit.MenuItem onClick={() => setRenaming(true)}>
              Rename
            </Ariakit.MenuItem>
          </Ariakit.Menu>
        )}
      </Ariakit.MenuProvider>
      {renaming && (
        <Ariakit.Dialog
          open
          modal={false}
          onClose={() => setRenaming(false)}
          style={dialogStyle}
        >
          <Ariakit.DialogHeading>Rename the file</Ariakit.DialogHeading>
          <input aria-label="File name" />
        </Ariakit.Dialog>
      )}
    </section>
  );
}

// The transition updates the app after the store closes for a moment, so the
// hovercard can unmount and mount again before it closes.
function NotesHovercard() {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <Ariakit.HovercardProvider
        open={open}
        setOpen={(nextOpen) => startTransition(() => setOpen(nextOpen))}
      >
        <Ariakit.HovercardAnchor
          render={<Ariakit.Button />}
          onClick={() => setOpen(true)}
        >
          Notes
        </Ariakit.HovercardAnchor>
        <Ariakit.Hovercard unmountOnHide style={popupStyle}>
          <Ariakit.HovercardHeading>Release notes</Ariakit.HovercardHeading>
          <Ariakit.Button>Copy notes</Ariakit.Button>
        </Ariakit.Hovercard>
      </Ariakit.HovercardProvider>
    </section>
  );
}

// The app opens a dialog when the menu closes.
function ReplyMenu() {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Reply</Ariakit.MenuButton>
        <Ariakit.Menu style={popupStyle} onClose={() => setOpen(true)}>
          <Ariakit.MenuItem>Insert image</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Discard the reply?</Ariakit.DialogHeading>
        <Ariakit.DialogDismiss>Discard</Ariakit.DialogDismiss>
      </Ariakit.Dialog>
    </section>
  );
}

// The app moves focus to the next step when the menu closes.
function StepMenu() {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) return;
    if (!opened) return;
    nextRef.current?.focus();
  }, [open, opened]);
  return (
    <section>
      <Ariakit.MenuProvider
        open={open}
        setOpen={(nextOpen) => {
          setOpen(nextOpen);
          if (nextOpen) {
            setOpened(true);
          }
        }}
      >
        <Ariakit.MenuButton>Step</Ariakit.MenuButton>
        <Ariakit.Menu style={popupStyle}>
          <Ariakit.MenuItem>First</Ariakit.MenuItem>
          <Ariakit.MenuItem>Second</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <Ariakit.Button ref={nextRef}>Next step</Ariakit.Button>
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
              <Ariakit.ComboboxItem key={value} value={value} />
            ))}
          </Ariakit.ComboboxPopover>
        </Ariakit.ComboboxProvider>
        <Ariakit.ComboboxProvider defaultSelectedValue="Apple">
          <Ariakit.ComboboxSelectLabel>Side</Ariakit.ComboboxSelectLabel>
          <Ariakit.ComboboxSelect />
          <Ariakit.ComboboxPopover style={popupStyle}>
            {fruits.map((value) => (
              <Ariakit.ComboboxItem key={value} value={value} />
            ))}
          </Ariakit.ComboboxPopover>
        </Ariakit.ComboboxProvider>
      </Ariakit.Dialog>
    </Ariakit.DialogProvider>
  );
}

// Neither popup here is a React ancestor of the other one, and the listbox
// stays in the DOM while it's hidden. One Escape must close only the popup that
// opened last.
function NoticeDialog() {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open notice</Ariakit.Button>
      <Ariakit.Dialog
        open={open}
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
            <Ariakit.ComboboxItem key={value} value={value} />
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
          <Ariakit.TooltipAnchor render={<Ariakit.Combobox />} />
          <Ariakit.Tooltip style={popupStyle}>Search garnishes</Ariakit.Tooltip>
          <Ariakit.ComboboxPopover style={popupStyle}>
            {fruits.map((value) => (
              <Ariakit.ComboboxItem key={value} value={value} />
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
  const [open, setOpen] = useState(false);
  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open welcome
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open}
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
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const matches = fruits.filter((fruit) =>
    fruit.toLowerCase().includes(value.toLowerCase()),
  );
  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open reminder
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Reminder</Ariakit.DialogHeading>
        <p>Sauces are made to order.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Sauce</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover
          render={matches.length ? <div /> : <section />}
          style={popupStyle}
        >
          {matches.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
          ))}
          {!matches.length && <div>No results</div>}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </section>
  );
}

// The offer renders another element when the field has a value, so its element
// changes while both popups are open. The listbox opened last, so one Escape
// must still close only the listbox.
function OfferDialog() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open offer</Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        hideOnInteractOutside={false}
        render={value ? <section /> : <div />}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Offer</Ariakit.DialogHeading>
        <p>Spreads are half price today.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Spread</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open recipe</Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        hideOnInteractOutside={false}
        render={comment ? <section /> : <div />}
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
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      {comment && <Ariakit.Button>Send comment</Ariakit.Button>}
    </section>
  );
}

// The banner moves to another region and gets another id when the field has a
// value, so its portal node and its id change while both popups are open. The
// banner must keep its place in the open order, so one Escape must still close
// only the listbox.
function BannerDialog() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [emptyRegion, setEmptyRegion] = useState<HTMLElement | null>(null);
  const [filledRegion, setFilledRegion] = useState<HTMLElement | null>(null);
  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open banner</Ariakit.Button>
      <div ref={setEmptyRegion} />
      <div ref={setFilledRegion} />
      <Ariakit.Dialog
        id={value ? "banner-filled" : "banner-empty"}
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        portal
        portalElement={value ? filledRegion : emptyRegion}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Banner</Ariakit.DialogHeading>
        <p>Dips are free today.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Dip</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section aria-label="Jam counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open coupon</Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        portal={!!value}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Coupon</Ariakit.DialogHeading>
        <p>Jams are two for one today.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Jam</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <section aria-label="Syrup counter">
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open voucher
      </Ariakit.Button>
      <div ref={setSlot} />
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        portal
        portalElement={value ? null : slot}
        hideOnInteractOutside={false}
        style={popupStyle}
      >
        <Ariakit.DialogHeading>Voucher</Ariakit.DialogHeading>
        <p>Syrups are free with pancakes.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Syrup</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section aria-label="Honey counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open ticket</Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        portal={!!value}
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
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Settings</Ariakit.DialogHeading>
        <label>
          Honey
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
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
  const [value, setValue] = useState("");
  return (
    <section aria-label="Tea counter">
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Open tip</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          portal={!value}
          hideOnInteractOutside={false}
          style={popupStyle}
        >
          <Ariakit.PopoverHeading>Tip</Ariakit.PopoverHeading>
          <p>Teas steep for three minutes.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Tea</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [value, setValue] = useState("");
  return (
    <section aria-label="Juice counter">
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton>Extras</Ariakit.MenuButton>
        <Ariakit.Menu
          portal={!value}
          hideOnInteractOutside={false}
          style={popupStyle}
        >
          <Ariakit.MenuItem>Ice</Ariakit.MenuItem>
          <Ariakit.MenuItem>Mint</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Juice</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section aria-label="Cider counter">
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Open receipt</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          portal={!value}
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
        open={preferencesOpen}
        onClose={() => setPreferencesOpen(false)}
        portal={false}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Preferences</Ariakit.DialogHeading>
        <label>
          Cider
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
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
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section aria-label="Milk counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open flyer</Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        portal={!value}
        backdrop={<div />}
        hideOnInteractOutside={isBackdropEvent}
        style={noteStyle}
      >
        <Ariakit.DialogHeading>Flyer</Ariakit.DialogHeading>
        <p>Milk is delivered every morning.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Milk</Ariakit.ComboboxLabel>
        <Ariakit.Combobox style={raisedStyle} />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [value, setValue] = useState("");
  return (
    <section aria-label="Butter counter">
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Open leaflet</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          portal={!value}
          backdrop={<div />}
          hideOnInteractOutside={isBackdropEvent}
          style={popupStyle}
        >
          <Ariakit.PopoverHeading>Leaflet</Ariakit.PopoverHeading>
          <p>Butter is churned on site.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Butter</Ariakit.ComboboxLabel>
        <Ariakit.Combobox style={raisedStyle} />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [open, setOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section aria-label="Cream counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open poster</Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        portal={!value}
        backdrop={<div />}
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
        open={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        portal={false}
        backdrop={false}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Options</Ariakit.DialogHeading>
        <label>
          Cream
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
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
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section aria-label="Yogurt counter">
      <Ariakit.Button onClick={() => setOpen(true)}>Open sign</Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        backdrop={value ? <div /> : false}
        hideOnInteractOutside={isBackdropEvent}
        style={noteStyle}
      >
        <Ariakit.DialogHeading>Sign</Ariakit.DialogHeading>
        <p>Yogurt is strained overnight.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Yogurt</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [value, setValue] = useState("");
  return (
    <section aria-label="Kefir counter">
      <Ariakit.PopoverProvider>
        <Ariakit.PopoverDisclosure>Open badge</Ariakit.PopoverDisclosure>
        <Ariakit.Popover
          backdrop={value ? <div /> : false}
          hideOnInteractOutside={isBackdropEvent}
          style={popupStyle}
        >
          <Ariakit.PopoverHeading>Badge</Ariakit.PopoverHeading>
          <p>Kefir is poured cold.</p>
        </Ariakit.Popover>
      </Ariakit.PopoverProvider>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Kefir</Ariakit.ComboboxLabel>
        <Ariakit.Combobox />
        <Ariakit.ComboboxPopover style={popupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  const [open, setOpen] = useState(false);
  const [choicesOpen, setChoicesOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section aria-label="Custard counter">
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open placard
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        backdrop={value ? <div /> : false}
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
        open={choicesOpen}
        onClose={() => setChoicesOpen(false)}
        portal={false}
        backdrop={false}
        style={dialogStyle}
      >
        <Ariakit.DialogHeading>Choices</Ariakit.DialogHeading>
        <label>
          Custard
          <input
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
      </Ariakit.Dialog>
    </section>
  );
}

// The pennant has a z-index, and a dialog gives the same one to its backdrop.
const pennantStyle = {
  ...noteStyle,
  zIndex: 1,
} as const;

// The listbox that uses this style stays above the backdrop of the pennant.
const raisedPopupStyle = {
  ...popupStyle,
  zIndex: 1,
};

// The backdrop that the pennant has while the field has a value. It's the only
// backdrop in the counter that has a color.
const dimBackdropStyle = {
  backgroundColor: "rgba(0, 0, 0, 0.1)",
};

// The pennant has a clear backdrop while the field is empty and a dim one of
// another element type while the field has a value, so React replaces the
// backdrop element while the pennant is open. The new backdrop must get the
// z-index of the pennant. The pennant must mark its new backdrop, so a click on
// it must close the pennant. The listbox must mark it too, so the same click
// must also close the listbox when it's open.
function PennantDialog() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  return (
    <section aria-label="Ghee counter">
      <Ariakit.Button onClick={() => setOpen(true)}>
        Open pennant
      </Ariakit.Button>
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        modal={false}
        backdrop={value ? <section style={dimBackdropStyle} /> : <div />}
        hideOnInteractOutside={isBackdropEvent}
        style={pennantStyle}
      >
        <Ariakit.DialogHeading>Pennant</Ariakit.DialogHeading>
        <p>Ghee is clarified on site.</p>
      </Ariakit.Dialog>
      <Ariakit.ComboboxProvider value={value} setValue={setValue}>
        <Ariakit.ComboboxLabel>Ghee</Ariakit.ComboboxLabel>
        <Ariakit.Combobox style={raisedStyle} />
        <Ariakit.ComboboxPopover style={raisedPopupStyle}>
          {fruits.map((value) => (
            <Ariakit.ComboboxItem key={value} value={value} />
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
  // The note renders inside the invoice, so it's a nested dialog, and React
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
  const [open, setOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [value, setValue] = useState("");
  const [jars, setJars] = useState(0);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const moved = !!value;
  const portal =
    move === "toPortalNode" || (move === "toPortal" ? moved : !moved);
  const note = noteOpen && (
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
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      <Ariakit.Button onClick={() => setJars((jars) => jars + 1)}>
        {`Add ${field.toLowerCase()}`}
      </Ariakit.Button>
      <p>{`${field} jars: ${jars}`}</p>
    </Ariakit.Dialog>
  );
  return (
    <section aria-label={`${field} counter`}>
      <Ariakit.Button onClick={() => setOpen(true)}>
        {`Open ${name.toLowerCase()}`}
      </Ariakit.Button>
      {move === "toPortalNode" && <div ref={setSlot} />}
      <Ariakit.Dialog
        open={open}
        onClose={() => setOpen(false)}
        portal={portal}
        portalElement={move === "toPortalNode" && !moved ? slot : null}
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
        {noteNested && note}
      </Ariakit.Dialog>
      {!noteNested && note}
    </section>
  );
}

// The label is modal and renders in a shadow root. Its button changes its
// portal, so the label moves between the shadow root and the default portal
// node in the document while it's open. A snapshot has only elements of the
// root that the label was in, so the label must take a new one after it moves
// to another root, and it must still disable the elements around it.
function ShadowLabelDialog() {
  const [open, setOpen] = useState(false);
  const [portal, setPortal] = useState(false);
  return (
    <section aria-label="Rice counter">
      <ShadowRoot name="label">
        <Ariakit.Button onClick={() => setOpen(true)}>
          Open label
        </Ariakit.Button>
        <Ariakit.Dialog
          open={open}
          onClose={() => setOpen(false)}
          portal={portal}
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
  children: ReactNode;
}

// Renders its children in a shadow root. The container is created when the host
// mounts, so the children render after that.
function ShadowRoot({ name, children }: ShadowRootProps) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const setHost = useCallback((host: HTMLDivElement | null) => {
    if (!host) {
      setContainer(null);
      return;
    }
    const shadowRoot = host.shadowRoot || host.attachShadow({ mode: "open" });
    const element =
      shadowRoot.querySelector<HTMLElement>("[data-shadow-container]") ||
      host.ownerDocument.createElement("div");
    element.dataset.shadowContainer = "";
    if (!element.isConnected) {
      shadowRoot.append(element);
    }
    setContainer(element);
  }, []);
  return (
    <>
      <div ref={setHost} data-shadow-host={name} />
      {container && createPortal(children, container)}
    </>
  );
}

// The dialog in the shadow root has the same id as the one in the document,
// which is allowed because ids are unique only in their root. The popups in the
// document don't mark it, so one Escape must still close only the listbox, and
// the next one must close only the dialog in the document.
function MemoDialog() {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <Ariakit.Button onClick={() => setOpen(true)}>Open memo</Ariakit.Button>
      <Ariakit.Dialog
        id="memo"
        open={open}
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
            <Ariakit.ComboboxItem key={value} value={value} />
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

interface ShadowHovercardProps {
  name: string;
  /** Whether the search input gets focus when the hovercard mounts. */
  autoFocus?: boolean;
}

// The document reports only the shadow host as the focused element, so the
// hovercard must ask the shadow root if the search input has focus.
function ShadowHovercard({ name, autoFocus = false }: ShadowHovercardProps) {
  const { open, setOpen, search, setSearch, count } = useSearchablePopup();
  return (
    <section>
      <CloseRequests label={name} count={count} />
      <ShadowRoot name={name}>
        <Ariakit.HovercardProvider open={open} setOpen={setOpen}>
          <Ariakit.HovercardAnchor
            render={<Ariakit.Button />}
            onClick={() => setOpen(true)}
          >
            {name}
          </Ariakit.HovercardAnchor>
          <Ariakit.Hovercard unmountOnHide={autoFocus} style={popupStyle}>
            <Ariakit.HovercardHeading>{`All ${name}`}</Ariakit.HovercardHeading>
            <input
              autoFocus={autoFocus}
              aria-label={`Search ${name}`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </Ariakit.Hovercard>
        </Ariakit.HovercardProvider>
      </ShadowRoot>
    </section>
  );
}

export default function Example() {
  return (
    <div style={{ display: "grid", gap: 24, justifyItems: "start" }}>
      <ActionsMenu />
      <ProfileHovercard />
      <BoldTooltip />
      <FruitComboboxSelect />
      <FruitSelect />
      <FruitCombobox />
      <SearchableFruitComboboxSelect />
      <BlockMenuCombobox />
      <VegetablesMenu />
      <TeamHovercard />
      <FruitsHovercard />
      <HerbsHovercard />
      <TermsHovercard />
      <NotesHovercard />
      <SortMenu />
      <FocusHovercard name="Ana" showOn="onFocus" />
      <FocusHovercard name="Bruno" showOn="onFocusVisible" />
      <Ariakit.Toolbar virtualFocus aria-label="People">
        <FocusHovercard
          name="Carla"
          showOn="onFocusVisible"
          anchor={<Ariakit.ToolbarItem />}
        />
      </Ariakit.Toolbar>
      <FocusHovercard name="Dora" showOn="onFocusVisible" delayed />
      <FocusHovercard name="Elisa" showOn="onFocus of the rendered element" />
      <FocusHovercard name="Fabio" showOn="onFocusVisible" pinned />
      <FocusHovercard name="Gina" showOn="onFocusVisible" counted />
      <FinalFocusHovercard title="Project" />
      <FinalFocusHovercard title="Invoice" preventScroll />
      <BudgetHovercard />
      <TripHovercard />
      <GuestsHovercard />
      <RowHovercard />
      <ToolbarHovercard />
      <ViewMenu />
      <ZoomMenu virtualFocus />
      <ZoomMenu virtualFocus={false} />
      <InsertMenu />
      <FileMenu />
      <ReplyMenu />
      <StepMenu />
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
      <ShadowHovercard name="Spices" />
      <ShadowHovercard name="Sauces" autoFocus />
    </div>
  );
}
