import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import { Input, InputField } from "@ariakit/ui/components/input.ariakit.react";
import {
  Nav,
  NavLink,
  NavLinkLabel,
  NavSlot,
} from "@ariakit/ui/components/nav.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import {
  Shell,
  ShellMain,
  ShellMainBody,
  ShellSidebar,
  ShellSidebarBody,
  ShellSidebarHeader,
} from "@ariakit/ui/components/shell.ariakit.react";
import type { TabRowFrameProps } from "@ariakit/ui/components/tabs.ariakit.react";
import {
  Tab,
  TabLabel,
  TabList,
  TabPanel,
  TabPanels,
  TabRow,
  TabRowButton,
  TabRowFrame,
  Tabs,
  TabSlot,
} from "@ariakit/ui/components/tabs.ariakit.react";
import { Tooltip } from "@ariakit/ui/components/tooltip.ariakit.react";
import {
  ArchiveIcon,
  HouseIcon,
  NotebookTextIcon,
  PanelLeftIcon,
  PlaneIcon,
  PlusIcon,
} from "lucide-react";
import { useId, useState } from "react";

interface Note {
  id: string;
  name: string;
  paragraphs: React.ReactNode[];
}

const initialNotes: Note[] = [
  {
    id: "note-trip",
    name: "Trip",
    paragraphs: [
      <>
        The night train leaves at 21:40 from platform 3. Board 20 minutes early,
        because the sleeping cars are at the far end. The{" "}
        <a href="#booking">booking</a> has the car and the berth numbers.
      </>,
      "The train arrives at 08:15. Leave the bags in the station lockers and walk to the old harbor for breakfast.",
      "The ferry to the island runs every two hours. Buy a return ticket, because the last boat back leaves at 18:30.",
      "Rent bicycles next to the pier. The coast road to the lighthouse is 14 km and mostly flat.",
      "The lighthouse closes at 16:00. Bring cash, because the ticket desk does not take cards.",
      "Dinner is at the fish market hall. The stalls at the back are cheaper and less crowded.",
      "On the second day, take the bus to the mountain village. The bus stop is behind the town hall.",
      "The trail to the waterfall takes three hours. Carry water, because there is no shop after the village.",
      "The return bus leaves at 17:10. If you miss it, a shared taxi waits at the same stop.",
      "The market on the square opens at 07:00 on Saturdays. Buy bread and cheese there for the train.",
      "The boat museum is free on the first Sunday of the month. Two hours are enough for both floors.",
      "Send the postcards from the island. The post office there has a stamp with the lighthouse on it.",
      "Keep the ferry receipt. The hotel gives a discount on breakfast with it.",
      "The tram to the station runs every ten minutes. A single ticket is valid for one hour.",
      "Check out before 11:00 on the last day. The day train home has a dining car, so skip the station cafe.",
    ],
  },
  {
    id: "note-workshop",
    name: "Workshop",
    paragraphs: [
      "Sand the shelf before the second coat of oil.",
      "The hinges for the cabinet door arrive on Friday.",
    ],
  },
  {
    id: "note-groceries",
    name: "Groceries",
    paragraphs: ["Oat milk, rye bread, and two lemons."],
  },
];

const notebooks = [
  { id: "all-notes", name: "All notes", icon: NotebookTextIcon },
  { id: "travel", name: "Travel", icon: PlaneIcon },
  { id: "home", name: "Home", icon: HouseIcon },
  { id: "archive", name: "Archive", icon: ArchiveIcon },
];

// Both rows share a margin to align the toggle with the tabs. Subtract the
// border width because rings take no space and switching themes mustn't move
// the tabs.
const tabsMargin = "calc(var(--spacing) * 2 - var(--ak-frame-border))";

/** The logo of the app: its mark and its name, in a part of a tab row. */
function NotesLogo(props: TabRowFrameProps) {
  const gradientId = useId();
  return (
    <TabRowFrame $p="var(--tab-padding)" className="font-semibold" {...props}>
      {/* The mark has the size of the other icons. */}
      <TabSlot>
        <svg viewBox="0 0 24 24" aria-hidden>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#fbbf24" />
              <stop offset="1" stopColor="#f97316" />
            </linearGradient>
          </defs>
          {/* A note with its bottom corner folded up. */}
          <path
            d="M6 0h12a6 6 0 0 1 6 6v9l-9 9H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6z"
            fill={`url(#${gradientId})`}
          />
          <path d="M24 15l-9 9v-5a4 4 0 0 1 4-4z" fill="#fde68a" />
          <path
            d="M6.5 7.5h11M6.5 12h7"
            stroke="#fff"
            strokeWidth="2.25"
            strokeLinecap="round"
          />
        </svg>
      </TabSlot>
      <TabLabel>Notes</TabLabel>
    </TabRowFrame>
  );
}

export default function Example() {
  const sidebarId = useId();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notes, setNotes] = useState(initialNotes);
  const [selectedId, setSelectedId] = useState<string | null | undefined>(
    "note-trip",
  );
  const [count, setCount] = useState(1);

  const addNote = () => {
    const id = `note-new-${count}`;
    setCount(count + 1);
    setNotes([...notes, { id, name: `Note ${count}`, paragraphs: [] }]);
    setSelectedId(id);
  };

  const renameNote = (id: string, name: string) => {
    setNotes((notes) =>
      notes.map((note) => (note.id === id ? { ...note, name } : note)),
    );
  };

  // The tab moves focus and selection to a neighbor before calling onRemove.
  const removeNote = (id: string) => {
    setNotes((notes) => notes.filter((note) => note.id !== id));
  };

  // Apply the new ID order after a drag or keyboard move. The list doesn't
  // reorder the data itself.
  const reorderNotes = (ids: string[]) => {
    setNotes((notes) =>
      [...notes].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)),
    );
  };

  // Without another tab, nothing can take the selection, so the last tab stays.
  const closable = notes.length > 1;

  return (
    // Each part resolves padding at its own font size. Account for the 1px tab
    // edge when aligning the rows.
    <Shell
      $darken={0.5}
      className="[--edge:1px] [--tab-padding:round(--spacing(3),1px)]"
    >
      {/* CSS can't pass the sticky row height to the page. Estimate scroll
          padding at the default text size for the row and bottom margin.
          Firefox and Safari clear only the field text, so include extra room
          for its padding, border and focus ring. */}
      <style>
        {
          "html { scroll-padding-block: calc(var(--spacing) * 10 + 1.75rem) calc(var(--spacing) * 4); }"
        }
      </style>
      {/* A separate Tabs keeps the toggle and logo fixed above the moving rows.
          Use a transparent strip to avoid covering the first tab. Without a
          panel, drop the corner notch so the row doesn't intercept presses
          below the tabs. */}
      <Tabs
        $outerEdge={false}
        $layer="transparent"
        $panelRoundedTop={false}
        $border="var(--edge)"
        $m={tabsMargin}
        className="sticky top-(--ak-frame-margin) z-3 col-[shell] row-[main-start/body-end] self-start justify-self-start"
      >
        <TabRow>
          {/* The tooltip describes the action. Keep the button name stable and
              expose the state through aria-expanded. */}
          <Tooltip text={sidebarOpen ? "Close sidebar" : "Open sidebar"}>
            <TabRowButton
              aria-label="Toggle sidebar"
              aria-expanded={sidebarOpen}
              aria-controls={sidebarId}
              $p="var(--tab-padding)"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              <TabSlot>
                <PanelLeftIcon />
              </TabSlot>
            </TabRowButton>
          </Tooltip>
          {/* Use a tab-sized logo to align with the toggle and tabs in both
              states. */}
          <NotesLogo separator />
        </TabRow>
      </Tabs>
      {/* The sidebar shares the shell background, so omit the edges against
          main and below its header. */}
      <ShellSidebar
        id={sidebarId}
        open={sidebarOpen}
        $show
        $width="sm"
        $border={false}
        $reveal="zoom"
        landmark="nav"
        aria-label="Notebooks"
      >
        {/* The header keeps the room of the row above, with the toggle button
            and the logo, so the links start below it. */}
        <ShellSidebarHeader $border={false} />
        <ShellSidebarBody>
          {/* Extend links by the tab margin minus its included border to
              balance the space on both sides. */}
          <div className="-me-[calc(--spacing(2)-var(--edge))]">
            <Nav $p="none">
              {notebooks.map((notebook, index) => (
                <NavLink
                  key={notebook.id}
                  href={`#${notebook.id}`}
                  aria-current={index === 0 ? "page" : undefined}
                >
                  <NavSlot>
                    <notebook.icon />
                  </NavSlot>
                  <NavLinkLabel>{notebook.name}</NavLinkLabel>
                </NavLink>
              ))}
            </Nav>
          </div>
        </ShellSidebarBody>
      </ShellSidebar>
      {/* Main takes all the room beside the sidebar, not a column of the
          default width, so the tabs fill the window. */}
      <ShellMain $size="auto">
        {/* Remove the padding so the selected first tab shares a straight edge
            with the panel when the sidebar is open. */}
        <Tabs
          selectedId={selectedId}
          setSelectedId={setSelectedId}
          $outerEdge={false}
          $darken={false}
          $border="var(--edge)"
          // Keep the same margin around the sticky row and panel so their
          // corners stay concentric with the shell during scrolling.
          $m={tabsMargin}
          className="col-[main] row-[main-header-start/body-end]"
        >
          <TabRow $sticky>
            {/* Reserve the toggle and logo width inside the row so scrolling
                and the glider account for it. Merge the edge and omit margins
                to end the space at the logo. Collapse the grid column as the
                sidebar opens. */}
            <span
              aria-hidden
              className={`invisible -ms-(--tabs-merge) grid h-0 shrink-0 transition-[grid-template-columns] duration-(--shell-time) ease-(--shell-ease) ${
                sidebarOpen ? "grid-cols-[0fr]" : "grid-cols-[1fr]"
              }`}
            >
              <span className="flex min-w-0 overflow-hidden">
                <TabRowFrame $p="var(--tab-padding)" $m={0}>
                  <TabSlot />
                </TabRowFrame>
                <NotesLogo separator $m={0} />
              </span>
            </span>
            <TabList aria-label="Open notes" onReorder={reorderNotes}>
              <Glider />
              {notes.map((note, index) => (
                <Tab
                  key={note.id}
                  id={note.id}
                  $p="var(--tab-padding)"
                  // While the sidebar is closed, the first tab is after the
                  // logo, so it also has a separator.
                  separator={!!index || !sidebarOpen}
                  onRemove={closable ? () => removeNote(note.id) : undefined}
                >
                  {note.name.trim() || "Untitled"}
                </Tab>
              ))}
            </TabList>
            {/* Keep the new-tab button outside the tab list and show its name
                in a tooltip. */}
            <Tooltip text="New note">
              <TabRowButton
                aria-label="New note"
                $p="var(--tab-padding)"
                separator
                onClick={addNote}
              >
                <TabSlot>
                  <PlusIcon />
                </TabSlot>
              </TabRowButton>
            </Tooltip>
          </TabRow>
          <TabPanels $p="none">
            {notes.map((note) => (
              <TabPanel key={note.id} tabId={note.id}>
                {/* The note stays on the center of the window, not of the
                    panel, so it doesn't move when the sidebar opens. */}
                <ShellMainBody $center="outer">
                  {/* The title field names its tab and takes focus instead of
                      the panel, whose ring the sticky frame would cover.
                      Stretch the field part because shell body fields default
                      to their content width. */}
                  <InputField>
                    <Input
                      aria-label="Title"
                      placeholder="Untitled"
                      value={note.name}
                      onChange={(event) =>
                        renameNote(note.id, event.target.value)
                      }
                      className="text-lg font-semibold"
                    />
                  </InputField>
                  <Prose>
                    {note.paragraphs.map((paragraph, index) => (
                      // The paragraphs of a note don't change order.
                      <p key={index}>{paragraph}</p>
                    ))}
                    {!note.paragraphs.length && <p>This note is empty.</p>}
                  </Prose>
                </ShellMainBody>
              </TabPanel>
            ))}
          </TabPanels>
        </Tabs>
      </ShellMain>
    </Shell>
  );
}
