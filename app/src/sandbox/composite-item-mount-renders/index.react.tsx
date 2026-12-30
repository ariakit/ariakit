import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { input } from "@ariakit/ui/styles/input";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import type { ReactNode, RefObject } from "react";
import { Profiler, Suspense, useLayoutEffect, useRef, useState } from "react";

const fruits = ["Apple", "Banana", "Orange"];

interface CountRendersProps {
  outputRef: RefObject<HTMLOutputElement | null>;
  children: ReactNode;
}

// Writes to the element directly so that the count doesn't cause a render. The
// production build of React doesn't call onRender, so the count stays at 0.
function CountRenders({ outputRef, children }: CountRendersProps) {
  const countRef = useRef(0);
  return (
    <Profiler
      id="items"
      onRender={(_id, phase) => {
        // A popup that opens again mounts new items, so the output goes back to 0.
        if (phase !== "mount") {
          countRef.current += 1;
        }
        if (!outputRef.current) return;
        outputRef.current.textContent = `${countRef.current}`;
      }}
    >
      {children}
    </Profiler>
  );
}

function EditMenu() {
  const outputRef = useRef<HTMLOutputElement>(null);
  return (
    <div className="flex items-center gap-4">
      <ak.MenuProvider>
        <ak.MenuButton {...popoverDisclosure.jsx()}>Edit</ak.MenuButton>
        <ak.Menu unmountOnHide {...popover.jsx()}>
          <CountRenders outputRef={outputRef}>
            <ak.MenuItem {...option.jsx()}>Undo</ak.MenuItem>
            <ak.MenuItem {...option.jsx()}>Redo</ak.MenuItem>
          </CountRenders>
        </ak.Menu>
      </ak.MenuProvider>
      <output ref={outputRef} aria-label="Menu item renders after mount">
        0
      </output>
    </div>
  );
}

function FruitSelect() {
  const outputRef = useRef<HTMLOutputElement>(null);
  return (
    <div className="flex items-center gap-4">
      <ak.SelectProvider defaultValue="">
        <ak.Select aria-label="Fruit" {...popoverDisclosure.jsx()}>
          Choose a fruit
        </ak.Select>
        <ak.SelectPopover unmountOnHide {...popover.jsx()}>
          <CountRenders outputRef={outputRef}>
            {fruits.map((fruit) => (
              <ak.SelectItem key={fruit} value={fruit} {...option.jsx()} />
            ))}
          </CountRenders>
        </ak.SelectPopover>
      </ak.SelectProvider>
      <output ref={outputRef} aria-label="Select item renders after mount">
        0
      </output>
    </div>
  );
}

/**
 * The popover stops being the composite element after the list inside it
 * mounts.
 */
function VegetableSelect() {
  const outputRef = useRef<HTMLOutputElement>(null);
  return (
    <div className="flex items-center gap-4">
      <ak.SelectProvider defaultValue="">
        <ak.Select aria-label="Vegetable" {...popoverDisclosure.jsx()}>
          Choose a vegetable
        </ak.Select>
        <ak.SelectPopover unmountOnHide {...popover.jsx()}>
          <ak.SelectHeading>Vegetables</ak.SelectHeading>
          <ak.SelectList>
            <CountRenders outputRef={outputRef}>
              {["Carrot", "Potato", "Tomato"].map((vegetable) => (
                <ak.SelectItem
                  key={vegetable}
                  value={vegetable}
                  {...option.jsx()}
                />
              ))}
            </CountRenders>
          </ak.SelectList>
        </ak.SelectPopover>
      </ak.SelectProvider>
      <output ref={outputRef} aria-label="Nested item renders after mount">
        0
      </output>
    </div>
  );
}

/** The list is always visible, so the HTML from the server has the items. */
export function FruitList() {
  return (
    <ak.SelectProvider defaultValue="Banana">
      <ak.SelectList alwaysVisible aria-label="Fruit list">
        {fruits.map((fruit) => (
          <ak.SelectItem key={fruit} value={fruit} {...option.jsx()} />
        ))}
      </ak.SelectList>
    </ak.SelectProvider>
  );
}

type LateFruitListProps = Pick<ak.SelectListProps, "role" | "render">;

/** The items hydrate after the list, because of the Suspense boundary. */
export function LateFruitList({ role, render }: LateFruitListProps) {
  return (
    <div className="flex items-start gap-4">
      <ak.SelectProvider defaultValue="">
        <ak.SelectList
          role={role}
          render={render}
          alwaysVisible
          aria-label="Fruit list"
        >
          <Suspense fallback={null}>
            {fruits.map((fruit) => (
              <ak.SelectItem
                key={fruit}
                value={fruit}
                {...option.jsx()}
                render={<button type="button" />}
              />
            ))}
          </Suspense>
        </ak.SelectList>
      </ak.SelectProvider>
      <ak.Button {...button.jsx()}>Save</ak.Button>
    </div>
  );
}

/** The popover becomes the list again when the list inside it goes away. */
function CitySelect() {
  const [recent, setRecent] = useState(true);
  return (
    <ak.SelectProvider defaultValue="">
      <ak.Select aria-label="City" {...popoverDisclosure.jsx()}>
        Choose a city
      </ak.Select>
      <ak.SelectPopover aria-label="Cities" {...popover.jsx()}>
        {recent ? (
          <>
            <ak.SelectList aria-label="Recent cities">
              <ak.SelectItem value="Lisbon" {...option.jsx()} />
            </ak.SelectList>
            <ak.Button onClick={() => setRecent(false)} {...button.jsx()}>
              Show all cities
            </ak.Button>
          </>
        ) : (
          ["Lisbon", "Oslo", "Tokyo"].map((city) => (
            <ak.SelectItem key={city} value={city} {...option.jsx()} />
          ))
        )}
      </ak.SelectPopover>
    </ak.SelectProvider>
  );
}

/** The `render` function replaces the role, so only the element has it. */
function FolderList() {
  return (
    <ak.SelectProvider defaultValue="">
      <ak.SelectList
        role="listbox"
        render={(props) => <div {...props} role="tree" />}
        alwaysVisible
        aria-label="Folders"
      >
        {["Inbox", "Archive"].map((folder) => (
          <ak.SelectItem key={folder} value={folder} {...option.jsx()} />
        ))}
      </ak.SelectList>
    </ak.SelectProvider>
  );
}

/** The combobox items set the role, because the select has no list element. */
function CategorySelect() {
  return (
    <ak.ComboboxProvider>
      <ak.SelectProvider defaultValue="Fruits">
        <ak.Select aria-label="Category" {...popoverDisclosure.jsx()} />
        <ak.SelectPopover aria-label="Categories" {...popover.jsx()}>
          <ak.Combobox aria-label="Search categories" {...input.jsx()} />
          <ak.ComboboxList role="tree" aria-label="Category tree">
            {["Fruits", "Vegetables"].map((category) => (
              <ak.SelectItem
                key={category}
                value={category}
                {...option.jsx()}
                render={<ak.ComboboxItem />}
              />
            ))}
          </ak.ComboboxList>
        </ak.SelectPopover>
      </ak.SelectProvider>
    </ak.ComboboxProvider>
  );
}

function FormatToolbar() {
  return (
    <ak.ToolbarProvider>
      <ak.Toolbar aria-label="Format" className="flex gap-2">
        <ak.ToolbarItem {...button.jsx()}>Bold</ak.ToolbarItem>
        <ak.ToolbarItem {...button.jsx()}>Italic</ak.ToolbarItem>
      </ak.Toolbar>
    </ak.ToolbarProvider>
  );
}

function NoteDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.jsx()}>Write a note</ak.DialogDisclosure>
      <ak.Dialog unmountOnHide aria-label="Note" {...dialog.jsx()}>
        <FormatToolbar />
        <ak.DialogDismiss {...button.jsx()}>Close</ak.DialogDismiss>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

/** The search field, which is the composite element, comes after the list. */
function FruitDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.jsx()}>Find a fruit</ak.DialogDisclosure>
      <ak.Dialog unmountOnHide aria-label="Fruit finder" {...dialog.jsx()}>
        <ak.ComboboxProvider>
          <ak.ComboboxList alwaysVisible aria-label="Results">
            {fruits.map((fruit) => (
              <ak.ComboboxItem key={fruit} value={fruit} {...option.jsx()} />
            ))}
          </ak.ComboboxList>
          <ak.Combobox aria-label="Search fruits" {...input.jsx()} />
        </ak.ComboboxProvider>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

/**
 * On small screens, every seat is a tab stop. The first render doesn't know the
 * screen size, so the grid stops being a composite element while it mounts.
 */
function SeatGrid({ children }: { children: ReactNode }) {
  const [isSmall, setIsSmall] = useState(false);
  useLayoutEffect(() => {
    const query = matchMedia("(max-width: 640px)");
    const update = () => setIsSmall(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return (
    <ak.CompositeProvider>
      <ak.Composite role="grid" aria-label="Seats" composite={!isSmall}>
        {children}
      </ak.Composite>
    </ak.CompositeProvider>
  );
}

function SeatDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.jsx()}>Choose a seat</ak.DialogDisclosure>
      <ak.Dialog unmountOnHide aria-label="Seat finder" {...dialog.jsx()}>
        <SeatGrid>
          <ak.CompositeRow role="row" aria-setsize={2} className="flex gap-2">
            {["1A", "1B"].map((seat) => (
              <ak.CompositeItem key={seat} role="gridcell" {...button.jsx()}>
                {seat}
              </ak.CompositeItem>
            ))}
          </ak.CompositeRow>
        </SeatGrid>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

function FormatTabs() {
  return (
    <ak.TabProvider defaultSelectedId="text">
      <ak.TabList aria-label="Tools">
        <ak.Tab id="text" {...button.jsx()}>
          Text
        </ak.Tab>
      </ak.TabList>
      <ak.TabPanel tabId="text">
        <FormatToolbar />
      </ak.TabPanel>
    </ak.TabProvider>
  );
}

export default function Example() {
  return (
    <div className="flex flex-col items-start gap-4 p-4">
      <EditMenu />
      <FruitSelect />
      <VegetableSelect />
      <CitySelect />
      <FolderList />
      <CategorySelect />
      <NoteDialog />
      <FruitDialog />
      <SeatDialog />
      <FormatTabs />
    </div>
  );
}
