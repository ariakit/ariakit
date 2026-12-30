import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { dialog } from "@ariakit/ui/styles/dialog";
import { input } from "@ariakit/ui/styles/input";
import { option } from "@ariakit/ui/styles/option";
import { popover, popoverDisclosure } from "@ariakit/ui/styles/popover";
import type { JSX } from "@solidjs/web";
import { createSignal, onSettled } from "solid-js";

const fruits = ["Apple", "Banana", "Orange"];

/** The popover becomes the list again when the list inside it goes away. */
function CitySelect() {
  const [recent, setRecent] = createSignal(true);
  return (
    <ak.SelectProvider defaultValue="">
      <ak.Select aria-label="City" {...popoverDisclosure.html()}>
        Choose a city
      </ak.Select>
      <ak.SelectPopover aria-label="Cities" {...popover.html()}>
        {recent() ? (
          <>
            <ak.SelectList aria-label="Recent cities">
              <ak.SelectItem value="Lisbon" {...option.html()} />
            </ak.SelectList>
            <ak.Button onClick={() => setRecent(false)} {...button.html()}>
              Show all cities
            </ak.Button>
          </>
        ) : (
          ["Lisbon", "Oslo", "Tokyo"].map((city) => (
            <ak.SelectItem value={city} {...option.html()} />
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
          <ak.SelectItem value={folder} {...option.html()} />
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
        <ak.Select aria-label="Category" {...popoverDisclosure.html()} />
        <ak.SelectPopover aria-label="Categories" {...popover.html()}>
          <ak.Combobox aria-label="Search categories" {...input.html()} />
          <ak.ComboboxList role="tree" aria-label="Category tree">
            {["Fruits", "Vegetables"].map((category) => (
              <ak.SelectItem
                value={category}
                {...option.html()}
                render={(props) => <ak.ComboboxItem {...props} />}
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
      <ak.Toolbar aria-label="Format" class="flex gap-2">
        <ak.ToolbarItem {...button.html()}>Bold</ak.ToolbarItem>
        <ak.ToolbarItem {...button.html()}>Italic</ak.ToolbarItem>
      </ak.Toolbar>
    </ak.ToolbarProvider>
  );
}

function NoteDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.html()}>Write a note</ak.DialogDisclosure>
      <ak.Dialog unmountOnHide aria-label="Note" {...dialog.html()}>
        <FormatToolbar />
        <ak.DialogDismiss {...button.html()}>Close</ak.DialogDismiss>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

/** The search field, which is the composite element, comes after the list. */
function FruitDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.html()}>Find a fruit</ak.DialogDisclosure>
      <ak.Dialog unmountOnHide aria-label="Fruit finder" {...dialog.html()}>
        {/* Solid resolves dialog focus after the items register, so use the
            combobox's automatic selection for the open list. */}
        <ak.ComboboxProvider defaultOpen>
          <ak.ComboboxList aria-label="Results">
            {fruits.map((fruit) => (
              <ak.ComboboxItem value={fruit} {...option.html()} />
            ))}
          </ak.ComboboxList>
          <ak.Combobox
            autoSelect="always"
            aria-label="Search fruits"
            {...input.html()}
          />
        </ak.ComboboxProvider>
      </ak.Dialog>
    </ak.DialogProvider>
  );
}

/**
 * On small screens, every seat is a tab stop. The first render doesn't know the
 * screen size, so the grid stops being a composite element while it mounts.
 */
function SeatGrid(props: { children: JSX.Element }) {
  const [isSmall, setIsSmall] = createSignal(false);
  onSettled(() => {
    const query = matchMedia("(max-width: 640px)");
    const update = () => setIsSmall(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  });
  return (
    <ak.CompositeProvider>
      <ak.Composite role="grid" aria-label="Seats" composite={!isSmall()}>
        {props.children}
      </ak.Composite>
    </ak.CompositeProvider>
  );
}

function SeatDialog() {
  return (
    <ak.DialogProvider>
      <ak.DialogDisclosure {...button.html()}>
        Choose a seat
      </ak.DialogDisclosure>
      <ak.Dialog unmountOnHide aria-label="Seat finder" {...dialog.html()}>
        <SeatGrid>
          <ak.CompositeRow role="row" aria-setsize={2} class="flex gap-2">
            {["1A", "1B"].map((seat) => (
              <ak.CompositeItem role="gridcell" {...button.html()}>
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
        <ak.Tab id="text" {...button.html()}>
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
    <div class="flex flex-col items-start gap-4 p-4">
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
