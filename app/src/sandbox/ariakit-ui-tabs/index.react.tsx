/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { Badge } from "@ariakit/ui/components/badge.ariakit.react";
import { CarouselButton } from "@ariakit/ui/components/carousel.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Glider } from "@ariakit/ui/components/glider.ariakit.react";
import { Input } from "@ariakit/ui/components/input.ariakit.react";
import {
  Popover,
  PopoverProvider,
} from "@ariakit/ui/components/popover.ariakit.react";
import type {
  TabRowProps,
  TabsProps,
} from "@ariakit/ui/components/tabs.ariakit.react";
import {
  Tab,
  TabLabel,
  TabList,
  TabPanel,
  TabPanels,
  TabProvider,
  TabRow,
  TabRowButton,
  TabRowFrame,
  TabSeparator,
  TabSlot,
  Tabs,
} from "@ariakit/ui/components/tabs.ariakit.react";
import { tab, tabList } from "@ariakit/ui/styles/tabs";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookOpenIcon,
  BracesIcon,
  EyeIcon,
  NotebookTextIcon,
  PanelLeftIcon,
  PlusIcon,
  SettingsIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

function BarPlacement() {
  const [offset, setOffset] = useState("edge");
  const [side, setSide] = useState<"start" | "end">("end");
  const [rtl, setRtl] = useState(false);
  const bar = { $offset: offset, $side: side };
  return (
    <div className="grid gap-4">
      <label>
        <input
          type="checkbox"
          checked={rtl}
          onChange={(event) => setRtl(event.target.checked)}
        />{" "}
        Tabs right to left
      </label>
      <label>
        Tab bar distance{" "}
        <select
          value={offset}
          onChange={(event) => setOffset(event.target.value)}
        >
          <option value="edge">Edge</option>
          <option value="halfway">Halfway</option>
          <option value="6px">6px</option>
          <option value="0px">Against the item</option>
          <option value="-3px">Over the item</option>
        </select>
      </label>
      <label>
        Tab bar side{" "}
        <select
          value={side}
          onChange={(event) =>
            setSide(event.target.value === "start" ? "start" : "end")
          }
        >
          <option value="end">Bottom</option>
          <option value="start">Top</option>
        </select>
      </label>
      <Tabs
        defaultSelectedId="placement-preview"
        $p={3}
        rtl={rtl}
        dir={rtl ? "rtl" : "ltr"}
        className="w-64 max-w-full"
      >
        <TabList
          aria-label="Bar placement"
          $p={3}
          className="[&>.ui-control]:shrink-0 [&>.ui-control]:whitespace-nowrap"
        >
          <Tab id="placement-preview" $kind="bevel" $selectedPush={1} bar={bar}>
            Preview
          </Tab>
          <Tab id="placement-code" $kind="flat" $selectedOffset={2} bar={bar}>
            Code
          </Tab>
          <Tab id="placement-settings" $kind="flat" bar={bar}>
            Project settings
          </Tab>
        </TabList>
        <TabPanel single>Switch tabs to move the bar.</TabPanel>
      </Tabs>
    </div>
  );
}

interface MessageProps {
  children: string;
}

// A message component, such as one from a translation library, makes the label
// children an element, so the label can't read its text.
function Message({ children }: MessageProps) {
  return <>{children}</>;
}

interface ActivityTabsProps {
  name: string;
  pinned?: boolean;
}

function ActivityTabs({ name, pinned }: ActivityTabsProps) {
  const activityId = `${name.toLowerCase()}-activity`;
  const reviewsId = `${name.toLowerCase()}-reviews`;
  const store = ak.useTabStore({ defaultSelectedId: activityId });
  const selectedId = ak.useStoreState(store, "selectedId");
  // Pinned panels keep their tabId when another tab becomes selected.
  return (
    <section className="grid gap-2">
      <h2>{name} updates</h2>
      <TabList store={store} aria-label={`${name} updates`}>
        <Tab id={activityId}>{name} activity</Tab>
        <Tab id={reviewsId}>{name} reviews</Tab>
      </TabList>
      <TabPanel store={store} single {...(pinned && { tabId: activityId })}>
        {selectedId === activityId
          ? `${name} activity updates`
          : `${name} review updates`}
      </TabPanel>
    </section>
  );
}

// Migrated from the tab-panel-shared-store sandbox without changes: Tab,
// TabList and TabPanel with explicit stores and no Tabs root.
function TabPanelSharedStore() {
  // Team's explicit store must take precedence over the surrounding provider.
  return (
    <div className="grid gap-6">
      <ActivityTabs name="Project" />
      <TabProvider defaultSelectedId="unrelated">
        <ActivityTabs name="Team" />
      </TabProvider>
      <ActivityTabs name="Pinned" pinned />
    </div>
  );
}

// Tabs built from permissions. Each hidden tab leaves a false, true, null, or
// undefined entry, which must render no tab.
function ConditionalTabs() {
  const [canEdit, setCanEdit] = useState(false);
  return (
    <div className="grid gap-4">
      <label>
        <input
          type="checkbox"
          checked={canEdit}
          onChange={(event) => setCanEdit(event.target.checked)}
        />{" "}
        Can edit project settings
      </label>
      <Tabs defaultSelectedId="conditional-overview">
        <TabList
          aria-label="Project pages"
          tabs={[
            { id: "conditional-overview", children: "Overview" },
            canEdit && { id: "conditional-settings", children: "Settings" },
            canEdit || {
              id: "conditional-request",
              children: "Request access",
            },
            { id: "conditional-activity", children: "Activity" },
          ]}
        />
        <TabPanels>
          <TabPanel tabId="conditional-overview">Project overview</TabPanel>
          {canEdit && (
            <TabPanel tabId="conditional-settings">Project settings</TabPanel>
          )}
          {!canEdit && (
            <TabPanel tabId="conditional-request">Ask an owner</TabPanel>
          )}
          <TabPanel tabId="conditional-activity">Project activity</TabPanel>
        </TabPanels>
      </Tabs>
      <Tabs defaultSelectedId="conditional-record-overview">
        <TabList
          aria-label="Project pages record"
          tabs={{
            "conditional-record-overview": "Overview",
            "conditional-record-settings": canEdit ? "Settings" : undefined,
            "conditional-record-request": canEdit ? null : "Request access",
            "conditional-record-activity": "Activity",
          }}
        />
        <TabPanels>
          <TabPanel single>
            <p className="text-sm">Project page details.</p>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  );
}

interface BrandButtonsTabsProps {
  /** The name of the next button, which a parent can leave out. */
  nextLabel?: string;
}

/**
 * Tabs whose scroll buttons take the brand layer: the previous button as an
 * element, and the next button as props that pass an optional name through.
 */
function BrandButtonsTabs({ nextLabel }: BrandButtonsTabsProps) {
  return (
    <Tabs className="w-64 max-w-full">
      <TabList
        aria-label="Overflowing strip with brand buttons"
        previousButton={<CarouselButton $layer="brand" />}
        nextButton={{ $layer: "brand", "aria-label": nextLabel }}
        tabs={["Overview", "Usage", "Styling", "Changelog"]}
      />
      <TabPanels>
        <TabPanel single>
          <p className="text-sm">The buttons take the brand color.</p>
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}

interface TabRowTabsProps {
  /** The prefix of the tab ids and the name of the tab list. */
  name: string;
  /** The index of the selected tab. */
  selected?: number;
  kind?: "folder" | "flat";
  /**
   * The padding of the tabs, which the buttons of the row take too, like they
   * take the kind.
   */
  padding?: number;
  /** Gives each tab a close mark that removes it. */
  closable?: boolean;
  /**
   * The label of a tab with aria-disabled. Like every tab, it stays focusable,
   * but it shows no close mark and doesn't close.
   */
  disabledLabel?: string;
  /** Stretches the tabs, with only the settings button after them. */
  stretch?: boolean;
  /** Hides the tab list, while the buttons of the row stay. */
  listHidden?: boolean;
  /** Renders the panel below the row. Defaults to `true`. */
  panel?: boolean;
  /**
   * Renames a tab on double-click, in a modal popover that is a child of the
   * tab. The popover renders in a portal, outside the tab element, but the key
   * presses in its field still reach the tab through the React tree.
   */
  renamable?: boolean;
  /** Paints the selected folder with a glider box. */
  glider?: boolean;
  tabsProps?: TabsProps;
  rowProps?: TabRowProps;
}

interface TabRowRenaming {
  label: string;
  anchor: HTMLElement;
}

const tabRowLabels = ["Quotes", "Billing", "Support"];

/**
 * Tabs in a row with a button before the tab list, a button after it, and a
 * button at the end of the row.
 */
function TabRowTabs({
  name,
  selected = 0,
  kind,
  padding,
  closable,
  stretch,
  panel = true,
  renamable,
  disabledLabel,
  listHidden,
  glider,
  tabsProps,
  rowProps,
}: TabRowTabsProps) {
  const id = name.toLowerCase().replaceAll(" ", "-");
  const [labels, setLabels] = useState(tabRowLabels);
  const [names, setNames] = useState(() => new Map<string, string>());
  const [renaming, setRenaming] = useState<TabRowRenaming>();
  return (
    <Tabs defaultSelectedId={`${id}-${tabRowLabels[selected]}`} {...tabsProps}>
      <TabRow {...rowProps}>
        <TabRowButton aria-label={`${name} sidebar`} $kind={kind} $p={padding}>
          <TabSlot>
            <PanelLeftIcon />
          </TabSlot>
        </TabRowButton>
        <TabList
          aria-label={name}
          $layout={stretch ? "stretch" : undefined}
          hidden={listHidden}
        >
          {labels.map((label) => (
            <Tab
              key={label}
              aria-disabled={label === disabledLabel || undefined}
              id={`${id}-${label}`}
              $kind={kind}
              $p={padding}
              separator
              onRemove={
                closable || renamable
                  ? () => setLabels(labels.filter((item) => item !== label))
                  : undefined
              }
              onDoubleClick={
                renamable
                  ? (event) =>
                      setRenaming({ label, anchor: event.currentTarget })
                  : undefined
              }
            >
              <TabLabel text={names.get(label) ?? label} />
              {renaming?.label === label && (
                <PopoverProvider
                  open
                  setOpen={(open) => {
                    if (!open) setRenaming(undefined);
                  }}
                >
                  <Popover
                    modal
                    aria-label={`Rename ${names.get(label) ?? label}`}
                    getAnchorRect={() =>
                      renaming.anchor.getBoundingClientRect()
                    }
                    finalFocus={renaming.anchor}
                  >
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const data = new FormData(event.currentTarget);
                        const value = data.get("name");
                        if (typeof value === "string" && value) {
                          setNames(new Map(names).set(label, value));
                        }
                        setRenaming(undefined);
                      }}
                    >
                      <Input
                        aria-label="Name"
                        name="name"
                        defaultValue={names.get(label) ?? label}
                      />
                    </form>
                  </Popover>
                </PopoverProvider>
              )}
            </Tab>
          ))}
          {glider && <Glider />}
        </TabList>
        {!stretch && (
          <TabRowButton
            aria-label={`${name} new tab`}
            $kind={kind}
            $p={padding}
            separator
          >
            <TabSlot>
              <PlusIcon />
            </TabSlot>
          </TabRowButton>
        )}
        {!stretch && <div className="grow" />}
        <TabRowButton aria-label={`${name} settings`} $kind={kind} $p={padding}>
          <TabSlot>
            <SettingsIcon />
          </TabSlot>
        </TabRowButton>
      </TabRow>
      {panel && (
        <TabPanels>
          <TabPanel single>
            <p className="text-sm">The panel of the selected tab.</p>
          </TabPanel>
        </TabPanels>
      )}
    </Tabs>
  );
}

interface TabRowFoldTabsProps {
  /** The prefix of the tab ids and the name of the tab list. */
  name: string;
  /**
   * Makes the row sticky in a scroll area of its own, so the frame of the row
   * follows the corners of the panel while the name folds.
   */
  sticky?: boolean;
}

/**
 * Tabs with a glider in a row whose only part before the tab list is the name
 * of a workspace. The name folds to no width, like the room of a logo that
 * moves into a sidebar as the sidebar opens. The box travels slowly.
 */
function TabRowFoldTabs({ name, sticky }: TabRowFoldTabsProps) {
  const id = name.toLowerCase().replaceAll(" ", "-");
  const [folded, setFolded] = useState(false);
  const tabs = (
    <Tabs
      defaultSelectedId={`${id}-${tabRowLabels[0]}`}
      $outerEdge={sticky ? false : undefined}
      $darken={sticky ? false : undefined}
      $p={sticky ? 2 : undefined}
      $m={sticky ? 2 : undefined}
      // The box travels longer than the name folds, so a fold can run during a
      // travel.
      className="[--glider-duration:3000ms]"
    >
      <TabRow $sticky={sticky}>
        {/* A grid column folds the name from its full width to none. The fold
            is slow and linear, so each frame of it shows. */}
        <span
          className={`grid shrink-0 self-center transition-[grid-template-columns] duration-2000 ease-linear ${
            folded ? "grid-cols-[0fr]" : "grid-cols-[1fr]"
          }`}
        >
          <span className="min-w-0 overflow-hidden">
            <span className="block px-3 text-sm font-semibold whitespace-nowrap">
              Acme
            </span>
          </span>
        </span>
        <TabList aria-label={name}>
          {tabRowLabels.map((label) => (
            <Tab key={label} id={`${id}-${label}`} separator>
              <TabLabel>{label}</TabLabel>
            </Tab>
          ))}
          <Glider />
        </TabList>
        <div className="grow" />
        <TabRowButton
          aria-label={`${name} hide name`}
          aria-pressed={folded}
          onClick={() => setFolded(!folded)}
        >
          <TabSlot>
            <PanelLeftIcon />
          </TabSlot>
        </TabRowButton>
      </TabRow>
      <TabPanels>
        <TabPanel single>
          <p className="text-sm">The panel of the selected tab.</p>
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
  if (!sticky) return tabs;
  return (
    <StickyScrollArea label={`${name} scroll area`}>{tabs}</StickyScrollArea>
  );
}

interface TabRowSidebarTabsProps {
  /** The prefix of the tab ids and the name of the tab list. */
  name: string;
  /**
   * Gives the tab list a fixed width, so the padding that the button changes
   * doesn't change the outer size of the tab list.
   */
  fixedWidth?: boolean;
}

/**
 * Tabs with a glider in a row that shows a button before the tab list only
 * while a sidebar is closed, like an app shell whose sidebar holds the button
 * while it is open. A checkbox stands for the sidebar.
 */
function TabRowSidebarTabs({ name, fixedWidth }: TabRowSidebarTabsProps) {
  const id = name.toLowerCase().replaceAll(" ", "-");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  return (
    <div className="grid gap-2">
      <label className="text-sm">
        <input
          type="checkbox"
          checked={sidebarOpen}
          onChange={(event) => setSidebarOpen(event.target.checked)}
        />{" "}
        {name} open
      </label>
      <Tabs
        defaultSelectedId={`${id}-${tabRowLabels[0]}`}
        // The box travels slowly, so a box that travels to its tab when the
        // padding of the tab list changes shows apart from one that moves at
        // once.
        className="[--glider-duration:2000ms]"
      >
        <TabRow>
          {!sidebarOpen && (
            <TabRowButton
              aria-label={`${name} open sidebar`}
              onClick={() => setSidebarOpen(true)}
            >
              <TabSlot>
                <PanelLeftIcon />
              </TabSlot>
            </TabRowButton>
          )}
          <TabList
            aria-label={name}
            className={fixedWidth ? "w-80" : undefined}
          >
            {tabRowLabels.map((label) => (
              <Tab key={label} id={`${id}-${label}`} separator>
                <TabLabel>{label}</TabLabel>
              </Tab>
            ))}
            <Glider />
          </TabList>
          <TabRowButton aria-label={`${name} new tab`} separator>
            <TabSlot>
              <PlusIcon />
            </TabSlot>
          </TabRowButton>
        </TabRow>
        <TabPanels>
          <TabPanel single>
            <p className="text-sm">The panel of the selected tab.</p>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </div>
  );
}

const tabRowItemCounts = new Map([
  ["Quotes", "1 item"],
  ["Billing", "128 items"],
  ["Support", "24 items"],
]);

interface TabRowStatusTabsProps {
  /** The prefix of the tab ids and the name of the tab list. */
  name: string;
}

/**
 * Tabs with a glider in a row that ends with the item count of the selected
 * tab, right after the tab list. The count loads a moment after the selection,
 * so it changes its width while the box travels, but the strip stays in place.
 * The count loads from an effect after a paint and a 300ms timer, and both wait
 * for the frames of a busy machine, so the count can load more than a second
 * after the selection. The travel takes four seconds, so it still runs then.
 */
function TabRowStatusTabs({ name }: TabRowStatusTabsProps) {
  const id = name.toLowerCase().replaceAll(" ", "-");
  const [selectedId, setSelectedId] = useState<string | null | undefined>(
    `${id}-${tabRowLabels[0]}`,
  );
  const selectedLabel = selectedId?.slice(id.length + 1) ?? "";
  const [loadedLabel, setLoadedLabel] = useState(selectedLabel);
  useEffect(() => {
    const timeout = setTimeout(() => setLoadedLabel(selectedLabel), 300);
    return () => clearTimeout(timeout);
  }, [selectedLabel]);
  const count =
    loadedLabel === selectedLabel
      ? tabRowItemCounts.get(selectedLabel)
      : "Loading";
  return (
    <Tabs
      selectedId={selectedId}
      setSelectedId={setSelectedId}
      className="[--glider-duration:4000ms]"
    >
      <TabRow>
        <TabRowButton aria-label={`${name} sidebar`}>
          <TabSlot>
            <PanelLeftIcon />
          </TabSlot>
        </TabRowButton>
        <TabList aria-label={name}>
          {tabRowLabels.map((label) => (
            <Tab key={label} id={`${id}-${label}`} separator>
              <TabLabel>{label}</TabLabel>
            </Tab>
          ))}
          <Glider />
        </TabList>
        <span
          role="status"
          aria-label={`${name} count`}
          className="self-center px-3 text-sm"
        >
          {count}
        </span>
      </TabRow>
      <TabPanels>
        <TabPanel single>
          <p className="text-sm">The panel of the selected tab.</p>
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}

interface TabRowExportTabsProps {
  /** The prefix of the tab ids and the name of the tab list. */
  name: string;
}

/**
 * Tabs with a glider in a row that shows an export button at its end only while
 * Billing is selected, so the button mounts and unmounts with the selection. An
 * element that takes the free space keeps the button away from the tab list, so
 * the tab list keeps its size. The travel is slow, so each frame of it shows.
 */
function TabRowExportTabs({ name }: TabRowExportTabsProps) {
  const id = name.toLowerCase().replaceAll(" ", "-");
  const [selectedId, setSelectedId] = useState<string | null | undefined>(
    `${id}-${tabRowLabels[0]}`,
  );
  return (
    <Tabs
      selectedId={selectedId}
      setSelectedId={setSelectedId}
      className="[--glider-duration:2000ms]"
    >
      <TabRow>
        <TabList aria-label={name}>
          {tabRowLabels.map((label) => (
            <Tab key={label} id={`${id}-${label}`} separator>
              <TabLabel>{label}</TabLabel>
            </Tab>
          ))}
          <Glider />
        </TabList>
        <div className="grow" />
        {selectedId === `${id}-Billing` && (
          <TabRowButton aria-label={`${name} export`}>
            <TabSlot>
              <ArrowRightIcon />
            </TabSlot>
          </TabRowButton>
        )}
      </TabRow>
      <TabPanels>
        <TabPanel single>
          <p className="text-sm">The panel of the selected tab.</p>
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}

// Every box passes an explicit defaultSelectedId with page-unique ids, so the
// first render already marks the selected tab.

interface TabRowFrameTabsProps {
  /** The name of the frame, and the prefix of the names of the parts. */
  name: string;
  /** The padding of the buttons, the frame, and the tabs. */
  padding?: number;
  /**
   * Whether the row has tabs and panels. Without them, the row holds only the
   * sidebar button and the logo, like a row in a layer above other tabs, so the
   * root is transparent and has no outer edge.
   */
  tabs?: boolean;
}

/**
 * Tabs in a row with a sidebar button, a static frame with a logo and a name,
 * the tab list, and a button that opens a tab. The frame has a separator before
 * it, between it and the sidebar button.
 */
function TabRowFrameTabs({ name, padding, tabs = true }: TabRowFrameTabsProps) {
  const id = name.toLowerCase().replaceAll(" ", "-");
  return (
    <Tabs
      defaultSelectedId={`${id}-${tabRowLabels[1]}`}
      $layer={tabs ? undefined : "transparent"}
      $outerEdge={tabs ? undefined : false}
    >
      <TabRow>
        <TabRowButton aria-label={`${name} sidebar`} $p={padding}>
          <TabSlot>
            <PanelLeftIcon />
          </TabSlot>
        </TabRowButton>
        <TabRowFrame separator $p={padding} className="font-semibold">
          <TabSlot>
            <NotebookTextIcon />
          </TabSlot>
          <TabLabel>{name}</TabLabel>
        </TabRowFrame>
        {tabs && (
          <TabList aria-label={name}>
            {tabRowLabels.map((label) => (
              <Tab key={label} id={`${id}-${label}`} $p={padding} separator>
                <TabLabel>{label}</TabLabel>
              </Tab>
            ))}
          </TabList>
        )}
        {tabs && (
          <TabRowButton aria-label={`${name} new tab`} $p={padding} separator>
            <TabSlot>
              <PlusIcon />
            </TabSlot>
          </TabRowButton>
        )}
      </TabRow>
      {tabs && (
        <TabPanels>
          <TabPanel single>
            <p className="text-sm">The panel of the selected tab.</p>
          </TabPanel>
        </TabPanels>
      )}
    </Tabs>
  );
}

const stickyOverflowLabels = [
  "Overview",
  "Getting started",
  "Usage",
  "API reference",
  "Styling",
  "Accessibility",
  "Examples",
  "Changelog",
];

interface StickyOverflowTabsProps {
  /** The name of the tab list, and the prefix of the tab ids. */
  name: string;
  /** Whether the strip fades its ends. */
  fade: boolean;
}

/**
 * A sticky row with more tabs than its strip shows, in a scroll area of its
 * own. The first tab is selected, so its folder meets the start corner of the
 * panel until the strip scrolls it out.
 */
function StickyOverflowTabs({ name, fade }: StickyOverflowTabsProps) {
  const id = name.toLowerCase().replaceAll(" ", "-");
  return (
    <StickyScrollArea label={`${name} scroll area`}>
      <Tabs
        defaultSelectedId={`${id}-0`}
        $outerEdge={false}
        $darken={false}
        $p={2}
        $m={2}
      >
        <TabRow $sticky>
          <TabList
            aria-label={name}
            $scrollFade={fade}
            tabs={Object.fromEntries(
              stickyOverflowLabels.map((label, index) => [
                `${id}-${index}`,
                label,
              ]),
            )}
          />
        </TabRow>
        <TabPanels>
          <TabPanel single>
            <p className="text-sm">The page of the selected tab.</p>
          </TabPanel>
        </TabPanels>
      </Tabs>
    </StickyScrollArea>
  );
}

interface StickyScrollAreaProps {
  /** The accessible name of the scroll area. */
  label: string;
  children: ReactNode;
}

/**
 * A size container is a scroll area of its own, so a sticky tab row and its
 * frame measure it and not the page. It starts and ends without sticky bars,
 * whatever the page around it has.
 */
function StickyScrollArea({ label, children }: StickyScrollAreaProps) {
  return (
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      className="@container-size h-64 w-full overflow-y-auto [--scrollport-end:0px] [--scrollport-start:0px]"
    >
      {children}
    </div>
  );
}

export default function TabsExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="The selected tab drops its bottom corners and merges into its panel. Each tab has its own panel. The tabs sit on the root's edge, and the selected first tab takes the root's corner, so it has no start curve."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel>
                …
              </TabPanel>
              <TabPanel>
                …
              </TabPanel>
              <TabPanel>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="folder-preview">
          <TabList aria-label="Default">
            <Tab id="folder-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="folder-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="folder-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel tabId="folder-preview">
              <p className="text-sm">The rendered component appears here.</p>
            </TabPanel>
            <TabPanel tabId="folder-code">
              <p className="text-sm">The source of the component.</p>
            </TabPanel>
            <TabPanel tabId="folder-usage">
              <p className="text-sm">How to use the component.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Shared panel"
        description="One shared panel follows the selected tab. With the middle tab selected, both curves show and the panel keeps its whole start corner."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="shared-code">
          <TabList aria-label="Shared panel">
            <Tab id="shared-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="shared-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="shared-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">One panel follows every tab.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="With padding"
        description="Padding on the root moves the tabs away from its edge. The selected first tab keeps its full start curve, and the root edge cuts the part that does not fit, so the panel corner stays square. The strip and the panel still reach the root's edge. Folder tabs take that padding from their own, so the strip grows only a little."
        stretch
        code={`
          <Tabs $p={1}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} defaultSelectedId="padded-preview">
          <TabList aria-label="With padding">
            <Tab id="padded-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="padded-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="padded-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The root has padding.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Block flow"
        description="The root sits in a block container instead of a flex one. The tabs and panels still sit on the root's edge, so the selected tab and the panels each show one edge, not two."
        stretch
        code={`
          <div>
            <Tabs>
              <TabList>
                <Tab>
                  <TabLabel>Preview</TabLabel>
                </Tab>
                <Tab>
                  <TabLabel>Code</TabLabel>
                </Tab>
              </TabList>
              <TabPanels>
                <TabPanel single>
                  …
                </TabPanel>
              </TabPanels>
            </Tabs>
          </div>
        `}
      >
        <div>
          <Tabs defaultSelectedId="flush-block-preview">
            <TabList aria-label="Block flow">
              <Tab id="flush-block-preview">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab id="flush-block-code">
                <TabLabel>Code</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">The root is a block-level box.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </div>
      </Example>

      <Example
        title="Flex root"
        description="A display class on the root replaces its default display. Here, the root is a flex column, and the panels grow to fill its height."
        stretch
        code={`
          <Tabs className="flex h-40 flex-col">
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
            </TabList>
            <TabPanels className="grow">
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs
          defaultSelectedId="flex-root-preview"
          className="flex h-40 flex-col"
        >
          <TabList aria-label="Flex root">
            <Tab id="flex-root-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="flex-root-code">
              <TabLabel>Code</TabLabel>
            </Tab>
          </TabList>
          <TabPanels className="grow">
            <TabPanel single>
              <p className="text-sm">The panels fill the root.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Without outer edge"
        description="The selected tab and panel keep their borders. The root has no visible border, and the strip keeps the color around the root."
        stretch
        code={`
          <Tabs $outerEdge={false} $darken={false}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs
          $outerEdge={false}
          $darken={false}
          defaultSelectedId="flush-hidden-preview"
        >
          <TabList aria-label="Without outer edge">
            <Tab id="flush-hidden-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="flush-hidden-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="flush-hidden-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">
                Only the selected tab and panel have borders.
              </p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Indented without outer edge"
        description="$indent moves the tabs away from the panel edge without padding above them. The selected first tab meets a rounded panel corner, and the tabs keep the full radius."
        stretch
        code={`
          <Tabs $outerEdge={false} $indent={3} $darken={false}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs
          $outerEdge={false}
          $indent={3}
          $darken={false}
          defaultSelectedId="indented-preview"
        >
          <TabList aria-label="Indented without outer edge">
            <Tab id="indented-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="indented-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="indented-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">
                The first tab sits away from the panel edge.
              </p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Indented to full radii"
        description='$indent="auto" leaves room for the full panel corner and the full curve of the selected first tab. It replaces the root padding beside the tabs, and the padding above them stays.'
        stretch
        code={`
          <Tabs $p={1} $indent="auto">
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} $indent="auto" defaultSelectedId="auto-indent-preview">
          <TabList aria-label="Indented to full radii">
            <Tab id="auto-indent-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="auto-indent-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="auto-indent-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">
                The panel corner and the tab curve keep the full radius.
              </p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Indented to a full radius beside square panel corners"
        description='With square panel corners, $indent="auto" leaves room only for the full curve of the selected first tab.'
        stretch
        code={`
          <Tabs $p={1} $indent="auto" $panelRoundedTop={false}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs
          $p={1}
          $indent="auto"
          $panelRoundedTop={false}
          defaultSelectedId="auto-indent-square-preview"
        >
          <TabList aria-label="Indented to a full radius beside square panel corners">
            <Tab id="auto-indent-square-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="auto-indent-square-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="auto-indent-square-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The tab curve keeps the full radius.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Indented to full radii with a thick root edge"
        description='When the root edge is wider than half of both radii, $indent="auto" still leaves exactly enough room for them.'
        stretch
        code={`
          <Tabs $p={1} $indent="auto" $rounded="xs" $border={3}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs
          $p={1}
          $indent="auto"
          $rounded="xs"
          $border={3}
          defaultSelectedId="auto-indent-thick-preview"
        >
          <TabList aria-label="Indented to full radii with a thick root edge">
            <Tab id="auto-indent-thick-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="auto-indent-thick-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="auto-indent-thick-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">
                The thick edge fills part of the indent.
              </p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Adaptive folder curve"
        description='$folderCurve="adapt" shrinks the curve of the selected first tab and the panel corner together, so both fit the padding instead of the root edge cutting the curve.'
        stretch
        code={`
          <Tabs $p={1} $folderCurve="adapt">
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} $folderCurve="adapt" defaultSelectedId="adapt-preview">
          <TabList aria-label="Adaptive folder curve">
            <Tab id="adapt-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="adapt-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="adapt-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">
                The tab curve and the panel corner share the padding.
              </p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Full folder curve beside a rounded panel corner"
        description="When the indent has room for the full curve of the selected first tab, the root edge cuts nothing, and the panel corner rounds with the space left after the curve."
        stretch
        code={`
          <Tabs $p={1} $indent={4}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} $indent={4} defaultSelectedId="cut-corner-preview">
          <TabList aria-label="Full folder curve beside a rounded panel corner">
            <Tab id="cut-corner-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="cut-corner-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="cut-corner-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">
                The panel corner takes the space after the curve.
              </p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Full-width strip with an adaptive curve on the last tab"
        description='With $folderCurve="adapt", the end curve of the selected last tab and the end corner of the panel shrink together.'
        stretch
        code={`
          <Tabs $p={1} $folderCurve="adapt">
            <TabList $layout="stretch">
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} $folderCurve="adapt" defaultSelectedId="adapt-last-usage">
          <TabList
            $layout="stretch"
            aria-label="Full-width strip with an adaptive curve on the last tab"
          >
            <Tab id="adapt-last-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="adapt-last-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="adapt-last-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The end corner follows the last tab.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Cut folder curve without outer edge"
        description='Without the outer edge, the curve adapts by default. With $folderCurve="cut", the cut still shows the edge, so it continues from the curve into the edge of the panel.'
        stretch
        code={`
          <Tabs $p={1} $folderCurve="cut" $outerEdge={false} $darken={false}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs
          $p={1}
          $folderCurve="cut"
          $outerEdge={false}
          $darken={false}
          defaultSelectedId="cut-edgeless-preview"
        >
          <TabList aria-label="Cut folder curve without outer edge">
            <Tab id="cut-edgeless-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="cut-edgeless-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="cut-edgeless-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The cut joins the edge of the panel.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Automatic indent with flat tabs"
        description='Flat tabs have no curves, so $indent="auto" has no effect, and the strip keeps its own padding.'
        stretch
        code={`
          <Tabs $indent="auto">
            <TabList $p={3}>
              <Tab $kind="flat">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab $kind="flat">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab $kind="flat">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $indent="auto" defaultSelectedId="auto-indent-flat-preview">
          <TabList $p={3} aria-label="Automatic indent with flat tabs">
            <Tab $kind="flat" id="auto-indent-flat-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab $kind="flat" id="auto-indent-flat-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab $kind="flat" id="auto-indent-flat-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">
                The strip padding stays the same on every side.
              </p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Full-width strip"
        description="The tabs share the strip's width, and the strip still reaches both ends of the root."
        stretch
        code={`
          <Tabs>
            <TabList $layout="stretch">
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="wide-code">
          <TabList $layout="stretch" aria-label="Full-width strip">
            <Tab id="wide-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="wide-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="wide-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Every tab is as wide as the others.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Full-width strip with the last tab selected"
        description="The last tab mirrors the first: the root edge cuts its full end curve, and the panel's end corner stays square."
        stretch
        code={`
          <Tabs $p={1}>
            <TabList $layout="stretch">
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} defaultSelectedId="wide-last-usage">
          <TabList
            $layout="stretch"
            aria-label="Full-width strip with the last tab selected"
          >
            <Tab id="wide-last-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="wide-last-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="wide-last-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The end corner follows the last tab.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      {/*
        Nested tabs fixtures. The inner tabs use $forceRounded, because
        concentric corners would shrink their radius to the size of a meet value
        that leaks from the outer tabs, which would hide the leak.
       */}
      <Example
        title="Tabs nested under a stretched strip"
        description="The inner tabs keep their own corners, though the outer strip is stretched and its last tab is selected."
        stretch
        code={`
          <Tabs>
            <TabList $layout="stretch">…</TabList>
            <TabPanels>
              <TabPanel single>
                <Tabs>
                  <TabList>…</TabList>
                  <TabPanels>…</TabPanels>
                </Tabs>
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="nested-outer-settings">
          <TabList $layout="stretch" aria-label="Nested outer tabs">
            <Tab id="nested-outer-profile">
              <TabLabel>Profile</TabLabel>
            </Tab>
            <Tab id="nested-outer-settings">
              <TabLabel>Settings</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <Tabs defaultSelectedId="nested-inner-general" $forceRounded>
                <TabList aria-label="Nested inner tabs">
                  <Tab id="nested-inner-general">
                    <TabLabel>General</TabLabel>
                  </Tab>
                  <Tab id="nested-inner-privacy">
                    <TabLabel>Privacy</TabLabel>
                  </Tab>
                </TabList>
                <TabPanels>
                  <TabPanel single>
                    <p className="text-sm">
                      The inner panel keeps its corners.
                    </p>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Tabs nested under a selected first tab"
        description="The inner start corner keeps its radius, though the outer first tab is selected."
        stretch
        code={`
          <Tabs>
            <TabList>…</TabList>
            <TabPanels>
              <TabPanel single>
                <Tabs>…</Tabs>
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="nested-first-profile">
          <TabList aria-label="Tabs nested under a selected first tab outer">
            <Tab id="nested-first-profile">
              <TabLabel>Profile</TabLabel>
            </Tab>
            <Tab id="nested-first-settings">
              <TabLabel>Settings</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <Tabs
                defaultSelectedId="nested-first-inner-privacy"
                $forceRounded
              >
                <TabList aria-label="Tabs nested under a selected first tab inner">
                  <Tab id="nested-first-inner-general">
                    <TabLabel>General</TabLabel>
                  </Tab>
                  <Tab id="nested-first-inner-privacy">
                    <TabLabel>Privacy</TabLabel>
                  </Tab>
                </TabList>
                <TabPanels>
                  <TabPanel single>
                    <p className="text-sm">The inner tabs keep their shape.</p>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Folder tabs nested under flat tabs"
        description="The outer panel keeps square corners. Only its own strip decides whether it holds folder tabs."
        stretch
        code={`
          <Tabs $p={1}>
            <TabList><Tab $kind="flat" />…</TabList>
            <TabPanels>
              <TabPanel single>
                <Tabs>…</Tabs>
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} defaultSelectedId="nested-flat-outer-profile">
          <TabList aria-label="Folder tabs nested under flat tabs outer">
            <Tab id="nested-flat-outer-profile" $kind="flat">
              <TabLabel>Profile</TabLabel>
            </Tab>
            <Tab id="nested-flat-outer-settings" $kind="flat">
              <TabLabel>Settings</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <Tabs
                defaultSelectedId="nested-flat-outer-inner-general"
                $forceRounded
              >
                <TabList aria-label="Folder tabs nested under flat tabs inner">
                  <Tab id="nested-flat-outer-inner-general">
                    <TabLabel>General</TabLabel>
                  </Tab>
                  <Tab id="nested-flat-outer-inner-privacy">
                    <TabLabel>Privacy</TabLabel>
                  </Tab>
                </TabList>
                <TabPanels>
                  <TabPanel single>
                    <p className="text-sm">The inner tabs keep their shape.</p>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Flat tabs nested under folder tabs"
        description="The inner panel keeps square corners, though the outer tabs are folders."
        stretch
        code={`
          <Tabs>
            <TabList>…</TabList>
            <TabPanels>
              <TabPanel single>
                <Tabs $p={1}>
                  <TabList>
                    <Tab $kind="flat" />…
                  </TabList>
                  …
                </Tabs>
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="nested-flat-inner-profile">
          <TabList aria-label="Flat tabs nested under folder tabs outer">
            <Tab id="nested-flat-inner-profile">
              <TabLabel>Profile</TabLabel>
            </Tab>
            <Tab id="nested-flat-inner-settings">
              <TabLabel>Settings</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <Tabs
                defaultSelectedId="nested-flat-inner-inner-general"
                $p={1}
                $forceRounded
              >
                <TabList aria-label="Flat tabs nested under folder tabs inner">
                  <Tab id="nested-flat-inner-inner-general" $kind="flat">
                    <TabLabel>General</TabLabel>
                  </Tab>
                  <Tab id="nested-flat-inner-inner-privacy" $kind="flat">
                    <TabLabel>Privacy</TabLabel>
                  </Tab>
                </TabList>
                <TabPanels>
                  <TabPanel single>
                    <p className="text-sm">The inner tabs keep their shape.</p>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Square panel corners nested under folder tabs"
        description="The inner panel keeps the square corners that it asks for."
        stretch
        code={`
          <Tabs>
            <TabList>…</TabList>
            <TabPanels>
              <TabPanel single>
                <Tabs $p={1} $panelRoundedTop={false}>…</Tabs>
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="nested-square-profile">
          <TabList aria-label="Square panel corners nested under folder tabs outer">
            <Tab id="nested-square-profile">
              <TabLabel>Profile</TabLabel>
            </Tab>
            <Tab id="nested-square-settings">
              <TabLabel>Settings</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <Tabs
                defaultSelectedId="nested-square-inner-general"
                $p={1}
                $forceRounded
                $panelRoundedTop={false}
              >
                <TabList aria-label="Square panel corners nested under folder tabs inner">
                  <Tab id="nested-square-inner-general">
                    <TabLabel>General</TabLabel>
                  </Tab>
                  <Tab id="nested-square-inner-privacy">
                    <TabLabel>Privacy</TabLabel>
                  </Tab>
                </TabList>
                <TabPanels>
                  <TabPanel single>
                    <p className="text-sm">The inner tabs keep their shape.</p>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Edgeless"
        description="The root has no edge, so the tabs and the panel draw none either."
        stretch
        code={`
          <Tabs $border={false}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $border={false} defaultSelectedId="edgeless-code">
          <TabList aria-label="Edgeless">
            <Tab id="edgeless-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="edgeless-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="edgeless-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">No edge around the folder.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Darkened strip without outer edge"
        description="The root paints its own edge transparent but keeps its padding and the darker strip. The selected tab and the panel keep drawing the edge."
        stretch
        code={`
          <Tabs $outerEdge={false} $p={1}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $outerEdge={false} $p={1} defaultSelectedId="hidden-code">
          <TabList aria-label="Darkened strip without outer edge">
            <Tab id="hidden-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="hidden-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="hidden-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">A folder with no card around it.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Darkened tabs and panel"
        description="A layer modifier on the tabs and the panel replaces their default lighten, so the selected tab and the panel are darker than the layer around the tabs, not lighter."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab $darken={0.5}>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab $darken={0.5}>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab $darken={0.5}>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels $darken={0.5}>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="darkened-code">
          <TabList aria-label="Darkened tabs and panel">
            <Tab id="darkened-preview" $darken={0.5}>
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="darkened-code" $darken={0.5}>
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="darkened-usage" $darken={0.5}>
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels $darken={0.5}>
            <TabPanel single>
              <p className="text-sm">The panel is darker than the page.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Adaptive root edge with padding"
        description="The root, the selected tab, and the panel show their edges only in high-contrast mode. Hidden, the panel border leaves no strip-colored line around the panel."
        stretch
        code={`
          <Tabs $edgeWeight="adaptive" $p={1}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $edgeWeight="adaptive" $p={1} defaultSelectedId="adaptive-code">
          <TabList aria-label="Adaptive root edge with padding">
            <Tab id="adaptive-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="adaptive-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="adaptive-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The edges show with more contrast.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Adaptive root edge"
        description="The selected tab lies on the hidden root edge and leaves no strip-colored line above it."
        stretch
        code={`
          <Tabs $edgeWeight="adaptive">
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $edgeWeight="adaptive" defaultSelectedId="adaptive-flush-code">
          <TabList aria-label="Adaptive root edge">
            <Tab id="adaptive-flush-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="adaptive-flush-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="adaptive-flush-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The edges show with more contrast.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Thick edge"
        description="A thicker root edge widens the seam that the selected tab and the panel share."
        stretch
        code={`
          <Tabs $border={3}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $border={3} defaultSelectedId="thick-code">
          <TabList aria-label="Thick edge">
            <Tab id="thick-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="thick-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="thick-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The seam is three pixels wide.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Brand edge"
        description="The brand edge keeps its own color around the root, along the selected tab's curves and around the panel."
        stretch
        code={`
          <Tabs $edge="brand" $edgeRaw>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $edge="brand" $edgeRaw defaultSelectedId="brand-edge-preview">
          <TabList aria-label="Brand edge">
            <Tab id="brand-edge-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="brand-edge-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="brand-edge-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The edge keeps the brand color.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Bold edge"
        description="A heavier translucent edge. The curves blend into the straight edges with no darker seams."
        stretch
        code={`
          <Tabs $edgeWeight="bold">
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $edgeWeight="bold" defaultSelectedId="bold-usage">
          <TabList aria-label="Bold edge">
            <Tab id="bold-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="bold-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="bold-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The edge is easier to see.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Square panel corners"
        description="The strip ends at the seam, and the panel keeps square top corners."
        stretch
        code={`
          <Tabs $panelRoundedTop={false}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $panelRoundedTop={false} defaultSelectedId="square-code">
          <TabList aria-label="Square panel corners">
            <Tab id="square-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="square-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="square-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The panel corners stay square.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Flat tabs"
        description="A flat tab is a plain button in the strip. The selected tab lifts off the strip as a pill."
        stretch
        code={`
          <Tabs $p={1}>
            <TabList>
              <Tab $kind="flat">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab $kind="flat">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab $kind="flat">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} defaultSelectedId="flat-code">
          <TabList aria-label="Flat tabs">
            <Tab $kind="flat" id="flat-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab $kind="flat" id="flat-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab $kind="flat" id="flat-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Flat tabs leave the corners square.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Bevel tabs"
        description="The selected tab rises with the gradient and inner shadow of a push button."
        stretch
        code={`
          <Tabs $p={1}>
            <TabList>
              <Tab $kind="bevel">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab $kind="bevel">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab $kind="bevel">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} defaultSelectedId="bevel-code">
          <TabList aria-label="Bevel tabs">
            <Tab $kind="bevel" id="bevel-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab $kind="bevel" id="bevel-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab $kind="bevel" id="bevel-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The selected tab looks pressable.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Folder tabs"
        description="The selected folder tab joins its panel. Arrow keys move focus without selecting."
        stretch
        code={`
          <Tabs selectOnMove={false}>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs selectOnMove={false} defaultSelectedId="folder-code">
          <TabList aria-label="Folder tabs">
            <Tab id="folder-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="folder-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="folder-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Press Enter to select a focused tab.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Tab panel with the ring of its field"
        description="Each note is a borderless field, and its tab panel shows the focus ring of the field. The tab panel doesn't take the focus itself, so the panels keep its ring."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel>Monday</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Tuesday</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel className="rounded-lg ak-outline ak-outline-brand ui-focus-visible-within:outline-2">
                <input className="outline-none" />
              </TabPanel>
              …
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="field-monday">
          <TabList aria-label="Tab panel with the ring of its field">
            <Tab id="field-monday">
              <TabLabel>Monday</TabLabel>
            </Tab>
            <Tab id="field-tuesday">
              <TabLabel>Tuesday</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            {["Monday", "Tuesday"].map((day) => (
              <TabPanel
                key={day}
                tabId={`field-${day.toLowerCase()}`}
                className="rounded-lg ak-outline ak-outline-brand ui-focus-visible-within:outline-2"
              >
                <input
                  aria-label={`${day} note`}
                  placeholder="Write a note"
                  className="w-full bg-transparent p-2 text-sm outline-none"
                />
              </TabPanel>
            ))}
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Static folder"
        description='A folder that is not a tab, such as a file name over its code. data-selected="true" makes it look selected, and it meets the panel like a selected first tab.'
        stretch
        code={`
          <Tabs>
            <div {...tabList.jsx()}>
              <div {...tab.jsx()} data-selected="true">
                <TabLabel>counter.tsx</TabLabel>
              </div>
            </div>
            <TabPanels>
              …
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs>
          <div {...tabList.jsx()}>
            <div {...tab.jsx()} data-selected="true">
              <TabLabel>counter.tsx</TabLabel>
            </div>
          </div>
          <TabPanels>
            <p className="text-sm">The code of the file.</p>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Static folder over a scrollable panel"
        description="The panel scrolls, so it takes the keyboard focus itself, and its focus ring crosses the static folder like it crosses a selected tab."
        stretch
        code={`
          <Tabs>
            <div {...tabList.jsx()}>
              <div {...tab.jsx()} data-selected="true">
                <TabLabel>notes.md</TabLabel>
              </div>
            </div>
            <TabPanels
              role="region"
              aria-label="notes.md"
              tabIndex={0}
              className="max-h-28 overflow-auto"
            >
              …
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs>
          <div {...tabList.jsx()}>
            <div {...tab.jsx()} data-selected="true">
              <TabLabel>notes.md</TabLabel>
            </div>
          </div>
          <TabPanels
            role="region"
            aria-label="notes.md"
            tabIndex={0}
            className="max-h-28 overflow-auto"
          >
            {Array.from({ length: 8 }, (_, index) => (
              <p key={index} className="text-sm">
                Note {index + 1} of the week.
              </p>
            ))}
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Stretched static folder"
        description="A static folder that fills its strip is both the first and the last folder, so it meets both panel corners like a selected tab in a full-width strip."
        stretch
        code={`
          <Tabs>
            <div {...tabList.jsx({ $layout: "stretch" })}>
              <div {...tab.jsx()} data-selected="true">
                <TabLabel>counter.tsx</TabLabel>
              </div>
            </div>
            <TabPanels>
              …
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs>
          <div {...tabList.jsx({ $layout: "stretch" })}>
            <div {...tab.jsx()} data-selected="true">
              <TabLabel>counter.tsx</TabLabel>
            </div>
          </div>
          <TabPanels>
            <p className="text-sm">The code of the file.</p>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Flat tabs without select on move"
        description="Arrow keys move focus without selecting. The brand fill marks the focused tab."
        stretch
        code={`
          <Tabs $p={1} selectOnMove={false}>
            <TabList>
              <Tab $kind="flat">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab $kind="flat">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab $kind="flat">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} selectOnMove={false} defaultSelectedId="manual-flat-code">
          <TabList aria-label="Flat tabs without select on move">
            <Tab $kind="flat" id="manual-flat-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab $kind="flat" id="manual-flat-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab $kind="flat" id="manual-flat-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Press Enter to select a focused tab.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Borderless flat tabs"
        description="A pill marks the selected tab while the tab panels have no border."
        stretch
        code={`
          <Tabs $border={false} $p={1}>
            <TabList>
              <Tab $kind="flat">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab $kind="flat">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab $kind="flat">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs
          $border={false}
          $p={1}
          defaultSelectedId="borderless-flat-preview"
        >
          <TabList aria-label="Borderless flat tabs">
            <Tab $kind="flat" id="borderless-flat-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab $kind="flat" id="borderless-flat-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab $kind="flat" id="borderless-flat-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The panel has no edge.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Borderless bevel tabs"
        description="A bevel pill marks the selected tab while the tab panels have no border."
        stretch
        code={`
          <Tabs $border={false} $p={1}>
            <TabList>
              <Tab $kind="bevel">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab $kind="bevel">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab $kind="bevel">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $border={false} $p={1} defaultSelectedId="borderless-bevel-usage">
          <TabList aria-label="Borderless bevel tabs">
            <Tab $kind="bevel" id="borderless-bevel-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab $kind="bevel" id="borderless-bevel-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab $kind="bevel" id="borderless-bevel-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The pill looks pressable.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Tab bar"
        description="A bar underlines the selected tab, and the tab keeps its own fill."
        stretch
        code={`
          <Tabs $p={1}>
            <TabList>
              <Tab $kind="flat" bar>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab $kind="flat" bar>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab $kind="flat" bar>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs $p={1} defaultSelectedId="bar-code">
          <TabList aria-label="Tab bar">
            <Tab $kind="flat" id="bar-preview" bar>
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab $kind="flat" id="bar-code" bar>
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab $kind="flat" id="bar-usage" bar>
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The bar marks the selected tab.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Small tabs"
        description="The strip sets the size of all its tabs."
        stretch
        code={`
          <Tabs>
            <TabList $size="sm">
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="small-code">
          <TabList $size="sm" aria-label="Small tabs">
            <Tab id="small-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="small-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="small-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Smaller labels and padding.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Tabs with icons"
        description="An icon slot before each label."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabSlot>
                  <Eye />
                </TabSlot>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabSlot>
                  <Braces />
                </TabSlot>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabSlot>
                  <BookOpen />
                </TabSlot>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="icons-code">
          <TabList aria-label="Tabs with icons">
            <Tab id="icons-preview">
              <TabSlot>
                <EyeIcon />
              </TabSlot>
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="icons-code">
              <TabSlot>
                <BracesIcon />
              </TabSlot>
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="icons-usage">
              <TabSlot>
                <BookOpenIcon />
              </TabSlot>
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">An icon before each label.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Tab with a badge"
        description="A badge slot after the Code label shows a count."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Code</TabLabel>
                <TabSlot $kind="box">
                  <Badge $kind="solid" $round>3</Badge>
                </TabSlot>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="badge-code">
          <TabList aria-label="Tab with a badge">
            <Tab id="badge-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="badge-code">
              <TabLabel>Code</TabLabel>
              <TabSlot $kind="box">
                <Badge $kind="solid" $round>
                  3
                </Badge>
              </TabSlot>
            </Tab>
            <Tab id="badge-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Three files changed in this commit.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Grown tab labels"
        description="A grown label fills a stretched tab and starts its text, so the badge sits at the end of the tab."
        stretch
        code={`
          <Tabs>
            <TabList $layout="stretch">
              <Tab>
                <TabLabel $grow>Inbox</TabLabel>
                <TabSlot $kind="box">
                  <Badge $kind="solid" $round>3</Badge>
                </TabSlot>
              </Tab>
              …
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="grown-inbox">
          <TabList aria-label="Grown tab labels" $layout="stretch">
            <Tab id="grown-inbox">
              <TabLabel $grow>Inbox</TabLabel>
              <TabSlot $kind="box">
                <Badge $kind="solid" $round>
                  3
                </Badge>
              </TabSlot>
            </Tab>
            <Tab id="grown-archive">
              <TabLabel $grow>Archive</TabLabel>
              <TabSlot $kind="box">
                <Badge $round>12</Badge>
              </TabSlot>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Three unread messages.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Tab labels with layout classes"
        description="Layout classes on a label apply as $grow does: grow fills a stretched tab, so the badge sits at the end, and text-start starts the text."
        stretch
        code={`
          <Tabs>
            <TabList $layout="stretch">
              <Tab>
                <TabLabel className="grow text-start">Inbox</TabLabel>
                <TabSlot $kind="box">
                  <Badge $kind="solid" $round>3</Badge>
                </TabSlot>
              </Tab>
              …
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="layout-class-inbox">
          <TabList
            aria-label="Tab labels with layout classes"
            $layout="stretch"
          >
            <Tab id="layout-class-inbox">
              <TabLabel className="grow text-start">Inbox</TabLabel>
              <TabSlot $kind="box">
                <Badge $kind="solid" $round>
                  3
                </Badge>
              </TabSlot>
            </Tab>
            <Tab id="layout-class-archive">
              <TabLabel className="grow text-start">Archive</TabLabel>
              <TabSlot $kind="box">
                <Badge $round>12</Badge>
              </TabSlot>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Three unread messages.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Semibold tab labels"
        description="A weight class on the labels applies to every tab, including the selected one."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel className="font-semibold">Preview</TabLabel>
              </Tab>
              …
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="semibold-code">
          <TabList aria-label="Semibold tab labels">
            <Tab id="semibold-preview">
              <TabLabel className="font-semibold">Preview</TabLabel>
            </Tab>
            <Tab id="semibold-code">
              <TabLabel className="font-semibold">Code</TabLabel>
            </Tab>
            <Tab id="semibold-usage">
              <TabLabel className="font-semibold">Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Every label is semibold.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Medium tabs"
        description="A weight class on the tabs replaces the normal weight of idle tabs. A weight above the button weight goes on the labels instead."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab className="font-medium">Preview</Tab>
              …
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="medium-code">
          <TabList aria-label="Medium tabs">
            <Tab id="medium-preview" className="font-medium">
              Preview
            </Tab>
            <Tab id="medium-code" className="font-medium">
              Code
            </Tab>
            <Tab id="medium-usage" className="font-medium">
              Usage
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Every tab is medium.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Tabs with bigint counts"
        description="Text with a bigint, such as a count from a database, sets the label text, so the selected label turns heavier and the tabs don't move."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>Files {fileCount}</Tab>
              <Tab>Issues {issueCount}</Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="bigint-files">
          <TabList aria-label="Tabs with bigint counts">
            <Tab id="bigint-files">Files {BigInt(10)}</Tab>
            <Tab id="bigint-issues">Issues {BigInt(3)}</Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Counts can be bigints.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Rich tab labels"
        description="A label with an element child sets text to its visible text, so the label turns heavier while selected and the tabs don't move."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel text="Code" />
              </Tab>
              <Tab>
                <TabLabel text="Pull requests">
                  <Message>Pull requests</Message>
                </TabLabel>
              </Tab>
              <Tab>
                <TabLabel text="Actions">
                  <Message>Actions</Message>
                </TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="rich-code">
          <TabList aria-label="Rich tab labels">
            <Tab id="rich-code">
              <TabLabel text="Code" />
            </Tab>
            <Tab id="rich-pulls">
              <TabLabel text="Pull requests">
                <Message>Pull requests</Message>
              </TabLabel>
            </Tab>
            <Tab id="rich-actions">
              <TabLabel text="Actions">
                <Message>Actions</Message>
              </TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The selected label is heavier.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Rich tab labels without text"
        description="Without text, a label with an element child keeps the normal weight while selected, so the tabs don't move."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel>
                  <Message>Code</Message>
                </TabLabel>
              </Tab>
              …
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="untexted-code">
          <TabList aria-label="Rich tab labels without text">
            <Tab id="untexted-code">
              <TabLabel>
                <Message>Code</Message>
              </TabLabel>
            </Tab>
            <Tab id="untexted-pulls">
              <TabLabel>
                <Message>Pull requests</Message>
              </TabLabel>
            </Tab>
            <Tab id="untexted-actions">
              <TabLabel>
                <Message>Actions</Message>
              </TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Every label keeps the normal weight.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Disabled tab"
        description="A disabled tab keeps its place in the strip and can take focus, but it cannot be selected."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab disabled>
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="disabled-usage">
          <TabList aria-label="Disabled tab">
            <Tab id="disabled-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <Tab id="disabled-code" disabled>
              <TabLabel>Code</TabLabel>
            </Tab>
            <Tab id="disabled-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The Code tab is not available.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Chevron separators"
        description="Chevrons between the tabs show that the stages come in order."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel>Drafts</TabLabel>
              </Tab>
              <TabSeparator $kind="chevron" />
              <Tab>
                <TabLabel>In review</TabLabel>
              </Tab>
              <TabSeparator $kind="chevron" />
              <Tab>
                <TabLabel>Published</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="stages-review">
          <TabList aria-label="Chevron separators">
            <Tab id="stages-drafts">
              <TabLabel>Drafts</TabLabel>
            </Tab>
            <TabSeparator $kind="chevron" />
            <Tab id="stages-review">
              <TabLabel>In review</TabLabel>
            </Tab>
            <TabSeparator $kind="chevron" />
            <Tab id="stages-published">
              <TabLabel>Published</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Two posts wait for a review.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Pipe separators"
        description="Pipes between the tabs, as in a browser. A pipe next to the selected, hovered or focused tab hides."
        stretch
        code={`
          <Tabs>
            <TabList>
              <Tab>
                <TabLabel>Preview</TabLabel>
              </Tab>
              <TabSeparator />
              <Tab>
                <TabLabel>Code</TabLabel>
              </Tab>
              <TabSeparator />
              <Tab>
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="pipes-preview">
          <TabList aria-label="Pipe separators">
            <Tab id="pipes-preview">
              <TabLabel>Preview</TabLabel>
            </Tab>
            <TabSeparator />
            <Tab id="pipes-code">
              <TabLabel>Code</TabLabel>
            </Tab>
            <TabSeparator />
            <Tab id="pipes-usage">
              <TabLabel>Usage</TabLabel>
            </Tab>
          </TabList>
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The pipe next to Preview hides.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Right to left"
        description="The curves and the chevrons mirror. The selected first tab meets the panel's start corner on the right, where the root edge cuts its curve. The rtl prop makes the arrow keys follow the same direction."
        stretch
        code={`
          <div dir="rtl">
            <Tabs rtl $p={1}>
              <TabList>
                <Tab>
                  <TabLabel>المسودات</TabLabel>
                </Tab>
                <TabSeparator $kind="chevron" />
                <Tab>
                  <TabLabel>قيد المراجعة</TabLabel>
                </Tab>
                <TabSeparator $kind="chevron" />
                <Tab>
                  <TabLabel>المنشورة</TabLabel>
                </Tab>
              </TabList>
              <TabPanels>
                <TabPanel single>
                  …
                </TabPanel>
              </TabPanels>
            </Tabs>
          </div>
        `}
      >
        {/* Drafts, In review and Published, with an Arabic panel line. */}
        <div dir="rtl" lang="ar">
          <Tabs rtl $p={1} defaultSelectedId="rtl-drafts">
            <TabList aria-label="مراحل النشر">
              <Tab id="rtl-drafts">
                <TabLabel>المسودات</TabLabel>
              </Tab>
              <TabSeparator $kind="chevron" />
              <Tab id="rtl-review">
                <TabLabel>قيد المراجعة</TabLabel>
              </Tab>
              <TabSeparator $kind="chevron" />
              <Tab id="rtl-published">
                <TabLabel>المنشورة</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">ثلاث مسودات قيد التحرير الآن.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </div>
      </Example>

      {/*
        No stretch and no wrapper: the root is a flex item of the box row, which
        is where a scrolling strip used to push the root past its container.
      */}
      <Example
        title="Overflowing strip"
        description="There are more tabs than fit, so the strip scrolls and cuts the last visible tab at its edge. The tabs come from a tabs array."
        code={`
          <Tabs>
            <TabList tabs={[…]} />
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs>
          <TabList
            aria-label="Overflowing strip"
            tabs={[
              "Overview",
              "Getting started",
              "Usage",
              "API reference",
              "Styling",
              "Accessibility",
              "Examples",
              "Changelog",
            ]}
          />
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">Scroll the strip to see every tab.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Overflowing strip without buttons"
        description="Without scroll buttons, as on a touch screen, the fades still keep each end of the strip clear of the panel's round corners. A selected tab that scrolls over a corner fades out before it reaches the corner. A selected last tab that leaves the end squares the end corner until the fade hides it."
        code={`
          <Tabs>
            <TabList buttons={false} tabs={[…]} />
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="no-buttons-usage">
          <TabList
            aria-label="Overflowing strip without buttons"
            buttons={false}
            tabs={{
              "no-buttons-overview": "Overview",
              "no-buttons-getting-started": "Getting started",
              "no-buttons-usage": "Usage",
              "no-buttons-api-reference": "API reference",
              "no-buttons-styling": "Styling",
              "no-buttons-accessibility": "Accessibility",
              "no-buttons-examples": "Examples",
              "no-buttons-changelog": "Changelog",
            }}
          />
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The panel corners stay round.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Overflowing strip without fades"
        description="Without fades, the tabs show up to the ends of the strip, so the panel squares a corner while tabs extend past it. At rest, the tabs past the end square the end corner."
        code={`
          <Tabs>
            <TabList $scrollFade={false} tabs={[…]} />
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="no-fades-usage">
          <TabList
            aria-label="Overflowing strip without fades"
            $scrollFade={false}
            tabs={{
              "no-fades-overview": "Overview",
              "no-fades-getting-started": "Getting started",
              "no-fades-usage": "Usage",
              "no-fades-api-reference": "API reference",
              "no-fades-styling": "Styling",
              "no-fades-accessibility": "Accessibility",
              "no-fades-examples": "Examples",
              "no-fades-changelog": "Changelog",
            }}
          />
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The end corner is square.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Overflowing strip scrolled to its end"
        description="At the end of the scroll, the curve of the selected last tab stays clear of the panel's rounded corner."
        stretch
        code={`
          <Tabs>
            <TabList tabs={[…]} />
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs
          defaultSelectedId="scrolled-changelog"
          className="w-64 max-w-full"
        >
          <TabList
            aria-label="Overflowing strip scrolled to its end"
            ref={(element) => {
              element?.scrollTo({ left: element.scrollWidth });
            }}
            tabs={{
              "scrolled-overview": "Overview",
              "scrolled-usage": "Usage",
              "scrolled-styling": "Styling",
              "scrolled-changelog": "Changelog",
            }}
          />
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The last tab is at the end.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="Overflowing strip with brand buttons"
        description="The scroll buttons take the brand layer, one as an element and one as props with an optional name left out, and they keep the Previous tabs and Next tabs names."
        stretch
        code={`
          <Tabs>
            <TabList
              tabs={[…]}
              previousButton={<CarouselButton $layer="brand" />}
              nextButton={{ $layer: "brand", "aria-label": nextLabel }}
            />
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <BrandButtonsTabs />
      </Example>

      <Example
        title="Overflowing strip with arrow icons"
        description="Fragments replace the chevrons of the scroll buttons with arrows, and the buttons keep the Previous tabs and Next tabs names."
        stretch
        code={`
          <Tabs>
            <TabList
              tabs={[…]}
              previousButton={<><ArrowLeftIcon /></>}
              nextButton={<><ArrowRightIcon /></>}
            />
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs className="w-64 max-w-full">
          <TabList
            aria-label="Overflowing strip with arrow icons"
            previousButton={
              <>
                <ArrowLeftIcon />
              </>
            }
            nextButton={
              <>
                <ArrowRightIcon />
              </>
            }
            tabs={["Overview", "Usage", "Styling", "Changelog"]}
          />
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The buttons show arrows.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>

      <Example
        title="On a brand layer"
        description="The strip darkens the brand surface, and the panel and the selected tab lift off it together."
        stretch
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4}>
            <Tabs>
              <TabList>
                <Tab>
                  <TabLabel>Preview</TabLabel>
                </Tab>
                <Tab>
                  <TabLabel>Code</TabLabel>
                </Tab>
                <Tab>
                  <TabLabel>Usage</TabLabel>
                </Tab>
              </TabList>
              <TabPanels>
                <TabPanel single>
                  …
                </TabPanel>
              </TabPanels>
            </Tabs>
          </Frame>
        `}
      >
        <Frame $layer="brand" $rounded="xl" $p={4}>
          <Tabs defaultSelectedId="on-brand-code">
            <TabList aria-label="On a brand layer">
              <Tab id="on-brand-preview">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab id="on-brand-code">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab id="on-brand-usage">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">The folder reads the brand surface.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Frame>
      </Example>

      <Example
        title="Transparent on a brand layer"
        description="A transparent root keeps the brand layer, so the strip takes no darker color, and the flat tabs and the panel stand on the brand surface."
        stretch
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4}>
            <Tabs $layer="transparent">
              <TabList>
                <Tab $kind="flat">
                  <TabLabel>Preview</TabLabel>
                </Tab>
                <Tab $kind="flat">
                  <TabLabel>Code</TabLabel>
                </Tab>
                <Tab $kind="flat">
                  <TabLabel>Usage</TabLabel>
                </Tab>
              </TabList>
              <TabPanels>
                <TabPanel single>
                  …
                </TabPanel>
              </TabPanels>
            </Tabs>
          </Frame>
        `}
      >
        <Frame $layer="brand" $rounded="xl" $p={4}>
          <Tabs $layer="transparent" defaultSelectedId="transparent-code">
            <TabList aria-label="Transparent on a brand layer">
              <Tab id="transparent-preview" $kind="flat">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab id="transparent-code" $kind="flat">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab id="transparent-usage" $kind="flat">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">The strip shows the brand surface.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Frame>
      </Example>

      <Example
        title="Without outer edge on a vivid light layer"
        description="A light layer without a chroma cap. The strip keeps the color around the root at full chroma, as a strip without fades does."
        stretch
        code={`
          <Frame $layer="#fef08a" $chromaMax={null} $rounded="xl" $p={4}>
            <Tabs $outerEdge={false} $darken={false}>
              <TabList>
                <Tab>
                  <TabLabel>Preview</TabLabel>
                </Tab>
                <Tab>
                  <TabLabel>Code</TabLabel>
                </Tab>
                <Tab>
                  <TabLabel>Usage</TabLabel>
                </Tab>
              </TabList>
              <TabPanels>
                <TabPanel single>
                  …
                </TabPanel>
              </TabPanels>
            </Tabs>
          </Frame>
        `}
      >
        <Frame $layer="#fef08a" $chromaMax={null} $rounded="xl" $p={4}>
          <Tabs
            $outerEdge={false}
            $darken={false}
            defaultSelectedId="vivid-light-code"
          >
            <TabList aria-label="Without outer edge on a vivid light layer">
              <Tab id="vivid-light-preview">
                <TabLabel>Preview</TabLabel>
              </Tab>
              <Tab id="vivid-light-code">
                <TabLabel>Code</TabLabel>
              </Tab>
              <Tab id="vivid-light-usage">
                <TabLabel>Usage</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">The strip keeps the vivid layer.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Frame>
      </Example>

      {/*
        Regression fixtures: Tabs scenarios migrated from the
        tab-panel-shared-store sandbox.
      */}
      <Example
        title="Tab panel shared store"
        description="Single panels with explicit stores: one nested in an unrelated TabProvider, and one pinned to its first tab with an explicit tabId."
        stretch
        code={`
          <TabList>
            <Tab>Project activity</Tab>
            <Tab>Project reviews</Tab>
          </TabList>
          <TabPanel single />
          <TabProvider>
            <TabList>
              <Tab>Team activity</Tab>
              <Tab>Team reviews</Tab>
            </TabList>
            <TabPanel single />
          </TabProvider>
        `}
      >
        <TabPanelSharedStore />
      </Example>

      <Example
        title="Tabs record"
        description="The tabs come from a record: its keys are the tab ids, and an entry can pass tab props, such as disabled."
        stretch
        code={`
          <Tabs>
            <TabList />
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <Tabs defaultSelectedId="record-usage">
          <TabList
            aria-label="Tabs record"
            tabs={{
              "record-preview": "Preview",
              "record-code": { children: "Code", disabled: true },
              "record-usage": "Usage",
            }}
          />
          <TabPanels>
            <TabPanel single>
              <p className="text-sm">The Code tab is not available.</p>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Example>
      <Example
        title="Conditional tabs"
        description="Tabs built from permissions. A hidden Settings or Request access entry is false, true, null, or undefined and renders no tab."
        stretch
        code={`
          <Tabs>
            <TabList
              tabs={[
                { id: "overview", children: "Overview" },
                canEdit && { id: "settings", children: "Settings" },
                canEdit || { id: "request", children: "Request access" },
                { id: "activity", children: "Activity" },
              ]}
            />
            <TabPanels>…</TabPanels>
          </Tabs>
        `}
      >
        <ConditionalTabs />
      </Example>
      {(["folder", "flat", "bevel"] as const).map((kind) => (
        <Example
          key={kind}
          title={`${kind} tab with a long label`}
          description="The label stays on one line and shows an ellipsis when the tab reaches its maximum width."
          stretch
          code={`
            <Tabs $p={1}>
              <TabList>
                <Tab $kind="${kind}" className="max-w-40">
                  <TabLabel>Project settings and permissions</TabLabel>
                </Tab>
                <Tab $kind="${kind}">
                  <TabLabel>Activity</TabLabel>
                </Tab>
              </TabList>
              <TabPanels>
                <TabPanel single>…</TabPanel>
              </TabPanels>
            </Tabs>
          `}
        >
          <Tabs $p={1} defaultSelectedId={`long-${kind}-settings`}>
            <TabList aria-label={`${kind} tab with a long label`}>
              <Tab
                id={`long-${kind}-settings`}
                $kind={kind}
                className="max-w-40"
              >
                <TabLabel>Project settings and permissions</TabLabel>
              </Tab>
              <Tab id={`long-${kind}-activity`} $kind={kind}>
                <TabLabel>Activity</TabLabel>
              </Tab>
            </TabList>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">Manage project access.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Example>
      ))}
      <Example
        title="Bar placement"
        description="Set a bar's distance and side without changing the tab's surface or corner radius."
        code={`<Tab $kind="flat" bar={{ $offset: 1.5, $side: "end" }}>Code</Tab>`}
      >
        <BarPlacement />
      </Example>

      <Example
        title="Tint and solid badges in box slots"
        description="A badge fills a box slot after the tab label."
        code={`
          <TabList>
            <Tab>
              <TabLabel>Issues</TabLabel>
              <TabSlot $kind="box">
                <Badge $kind="solid" $round>3</Badge>
              </TabSlot>
            </Tab>
            <Tab>
              <TabLabel>Billing</TabLabel>
              <TabSlot $kind="box">
                <Badge $layer="success">Save 20%</Badge>
              </TabSlot>
            </Tab>
          </TabList>
        `}
      >
        <Tabs>
          <TabList aria-label="Tabs with badges">
            <Tab id="box-issues">
              <TabLabel>Issues</TabLabel>
              <TabSlot $kind="box">
                <Badge $kind="solid" $round>
                  3
                </Badge>
              </TabSlot>
            </Tab>
            <Tab id="box-billing">
              <TabLabel>Billing</TabLabel>
              <TabSlot $kind="box">
                <Badge $layer="success">Save 20%</Badge>
              </TabSlot>
            </Tab>
          </TabList>
        </Tabs>
      </Example>
      <Example
        title="Tab row"
        description="Buttons on the row of the tabs look like tabs that are not selected, and the strip color fills the row behind them. Beside a button, the outer tab is not at the corner of the root, so its selected folder keeps its full curve, under the button, and the panel keeps its round corner. The separator between a selected tab and a button hides. The boxes show the first, the last, and the middle tab selected, the last two without the outer edge, then flat tabs with padding, a right-to-left row, tabs with a close mark (the last one disabled, without a mark), stretched tabs with a button after them, a row with no panel below it, closable tabs that rename on double-click, and a row with scroll buttons that always show, whose tab list is hidden."
        wide
        code={`
          <Tabs>
            <TabRow>
              <TabRowButton aria-label="Sidebar">
                …
              </TabRowButton>
              <TabList>
                <Tab separator>Quotes</Tab>
                <Tab separator>Billing</Tab>
                <Tab separator>Support</Tab>
              </TabList>
              <TabRowButton aria-label="New tab" separator>
                …
              </TabRowButton>
              <div className="grow" />
              <TabRowButton aria-label="Settings">
                …
              </TabRowButton>
            </TabRow>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>

          <Tabs $outerEdge={false} $darken={false}>
            …
          </Tabs>

          <Tabs $p={1}>
            <TabRow>
              <TabRowButton $kind="flat">
                …
              </TabRowButton>
              <TabList>
                <Tab $kind="flat">Quotes</Tab>
                …
              </TabList>
            </TabRow>
          </Tabs>

          <Tab onRemove={removeQuotes}>Quotes</Tab>
        `}
      >
        <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(min(26rem,100%),1fr))] gap-4">
          <TabRowTabs name="Tab row" />
          <TabRowTabs name="Tab row last" selected={2} />
          <TabRowTabs
            name="Tab row no edge"
            selected={1}
            tabsProps={{ $outerEdge: false, $darken: false }}
          />
          <TabRowTabs
            name="Tab row no edge last"
            selected={2}
            tabsProps={{ $outerEdge: false, $darken: false }}
          />
          <TabRowTabs name="Tab row flat" kind="flat" tabsProps={{ $p: 1 }} />
          <TabRowTabs name="Tab row compact" padding={0} />
          <div dir="rtl">
            <TabRowTabs
              name="Tab row right to left"
              tabsProps={{ rtl: true }}
            />
          </div>
          <TabRowTabs
            name="Tab row closable"
            closable
            disabledLabel="Support"
          />
          <TabRowTabs name="Tab row stretch" selected={2} stretch />
          <TabRowTabs name="Tab row without a panel" panel={false} />
          <TabRowTabs name="Tab row rename" renamable />
          <TabRowTabs
            name="Tab row hidden list"
            listHidden
            rowProps={{ $buttons: "always" }}
          />
        </div>
      </Example>
      <Example
        title="Sticky tab row"
        description="The row stays at the top of a scroll area while the area scrolls the panel. A frame keeps the edge and the round corners of the panel in view, with the margin of the tabs around it, and the strip color covers the content that scrolls past the frame."
        stretch
        code={`
          <Tabs $outerEdge={false} $darken={false} $p={2} $m={2}>
            <TabRow $sticky>
              <TabList>
                <Tab>
                  <TabLabel>Preview</TabLabel>
                </Tab>
                <Tab>
                  <TabLabel>Code</TabLabel>
                </Tab>
              </TabList>
              <TabRowButton />
            </TabRow>
            <TabPanels>
              <TabPanel>
                …
              </TabPanel>
              <TabPanel>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <StickyScrollArea label="Sticky tab row scroll area">
          <Tabs
            defaultSelectedId="sticky-preview"
            $outerEdge={false}
            $darken={false}
            $p={2}
            $m={2}
          >
            <TabRow $sticky>
              <TabList aria-label="Sticky tab row">
                <Tab id="sticky-preview">
                  <TabLabel>Preview</TabLabel>
                </Tab>
                <Tab id="sticky-code" separator>
                  <TabLabel>Code</TabLabel>
                </Tab>
              </TabList>
              <TabRowButton aria-label="Sticky tab row new tab" separator>
                <TabSlot>
                  <PlusIcon />
                </TabSlot>
              </TabRowButton>
            </TabRow>
            <TabPanels $p="none">
              <TabPanel tabId="sticky-preview">
                {/* Bands that reach the edges show where the frame cuts the
                    content. Each line takes a press, so a press shows which
                    part of the row and the frame lets the content take it. */}
                {Array.from({ length: 12 }, (_, index) => (
                  <label
                    key={index}
                    className="flex items-center gap-2 px-3 py-2 text-sm even:bg-current/10"
                  >
                    <input type="checkbox" />
                    Preview line {index + 1}
                  </label>
                ))}
              </TabPanel>
              <TabPanel tabId="sticky-code">
                <p className="px-3 py-2 text-sm">A short panel.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </StickyScrollArea>
      </Example>
      <Example
        title="Sticky tab row with a glider"
        description="A glider in the strip of a sticky row, with a travel of one second. The panel and the frame of the row follow the selected box, so the top corners of the frame change with those of the panel while the box travels. In the second row, a name before the strip folds to no width when you hide it, and the corners of the frame follow those of the panel while the first tab moves to the edge of the panel."
        stretch
        code={`
          <Tabs
            $outerEdge={false}
            $darken={false}
            $p={2}
            $m={2}
            className="[--glider-duration:1s]"
          >
            <TabRow $sticky>
              <TabList>
                <Tab>Day</Tab>
                <Tab separator>Week</Tab>
                <Tab separator>Month</Tab>
                <Glider />
              </TabList>
              <TabRowButton separator />
            </TabRow>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <StickyScrollArea label="Sticky tab row with a glider scroll area">
          {/* A slow travel shows the corners change over many frames. */}
          <Tabs
            defaultSelectedId="sticky-glider-day"
            $outerEdge={false}
            $darken={false}
            $p={2}
            $m={2}
            className="[--glider-duration:1s]"
          >
            <TabRow $sticky>
              <TabList aria-label="Sticky tab row with a glider">
                {["Day", "Week", "Month"].map((period, index) => (
                  <Tab
                    key={period}
                    id={`sticky-glider-${period.toLowerCase()}`}
                    separator={!!index}
                  >
                    <TabLabel>{period}</TabLabel>
                  </Tab>
                ))}
                <Glider />
              </TabList>
              <TabRowButton
                aria-label="Sticky tab row with a glider new tab"
                separator
              >
                <TabSlot>
                  <PlusIcon />
                </TabSlot>
              </TabRowButton>
            </TabRow>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">The events of the selected period.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </StickyScrollArea>
        <TabRowFoldTabs name="Sticky tab row glider fold" sticky />
      </Example>
      <Example
        title="Sticky tab row with an overflowing strip"
        description="Sticky rows whose strips scroll, the first with fades and the second without. While the strip scrolls, the frame of the row squares and opens its top corners with those of the panel."
        stretch
        code={`
          <Tabs $outerEdge={false} $darken={false} $p={2} $m={2}>
            <TabRow $sticky>
              <TabList tabs={…} />
            </TabRow>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>

          <TabList $scrollFade={false} tabs={…} />
        `}
      >
        <StickyOverflowTabs name="Sticky strip with fades" fade />
        <StickyOverflowTabs name="Sticky strip without fades" fade={false} />
      </Example>
      <Example
        title="Tab row frame"
        description="A static part of a tab row, with a logo and a name, between a sidebar button and the tabs. It has the box of a tab that is not selected, so with the same padding, its icon and its name line up with those of the buttons and the tabs. It has no hover surface, so the separator before it stays while the pointer is on it. The second row has less padding, and the third row has only the sidebar button and the logo, on a transparent root with no outer edge, like a row in a layer above other tabs."
        stretch
        code={`
          <Tabs>
            <TabRow>
              <TabRowButton aria-label="Notes sidebar">
                …
              </TabRowButton>
              <TabRowFrame separator className="font-semibold">
                <TabSlot>
                  <NotebookTextIcon />
                </TabSlot>
                <TabLabel>Notes</TabLabel>
              </TabRowFrame>
              <TabList>
                <Tab separator>Quotes</Tab>
                …
              </TabList>
              <TabRowButton aria-label="Notes new tab" separator>
                …
              </TabRowButton>
            </TabRow>
            …
          </Tabs>

          <TabRowFrame $p={1} separator>
            …
          </TabRowFrame>
        `}
      >
        <TabRowFrameTabs name="Notes" />
        <TabRowFrameTabs name="Compact notes" padding={1} />
        <TabRowFrameTabs name="Logo" tabs={false} />
      </Example>
      <Example
        title="Transparent tabs over a pattern"
        description="Transparent roots on a striped surface. The strip of a tab list and the row of a tab row paint no strip color, so the stripes show under the tabs and the buttons. The panels keep their surface."
        stretch
        code={`
          <div className="bg-[repeating-linear-gradient(…)]">
            <Tabs $layer="transparent">
              <TabList>
                …
              </TabList>
              <TabPanels>
                …
              </TabPanels>
            </Tabs>
            <Tabs $layer="transparent">
              <TabRow>
                <TabRowButton />
                <TabList>
                  …
                </TabList>
              </TabRow>
              <TabPanels>
                …
              </TabPanels>
            </Tabs>
          </div>
        `}
      >
        {/* The stripes are under the tabs, so any strip color that the roots
            paint covers them. */}
        <div className="grid gap-4 rounded-xl bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,currentColor_20%,transparent)_0_6px,transparent_6px_12px)] p-4">
          <Tabs
            $layer="transparent"
            defaultSelectedId="transparent-pattern-list-Billing"
          >
            <TabList aria-label="Transparent tab list over a pattern">
              {tabRowLabels.map((label) => (
                <Tab key={label} id={`transparent-pattern-list-${label}`}>
                  <TabLabel>{label}</TabLabel>
                </Tab>
              ))}
            </TabList>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">The strip shows the stripes.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
          <Tabs
            $layer="transparent"
            defaultSelectedId="transparent-pattern-row-Billing"
          >
            <TabRow>
              <TabRowButton aria-label="Transparent tab row over a pattern sidebar">
                <TabSlot>
                  <PanelLeftIcon />
                </TabSlot>
              </TabRowButton>
              <TabList aria-label="Transparent tab row over a pattern">
                {tabRowLabels.map((label) => (
                  <Tab key={label} id={`transparent-pattern-row-${label}`}>
                    <TabLabel>{label}</TabLabel>
                  </Tab>
                ))}
              </TabList>
            </TabRow>
            <TabPanels>
              <TabPanel single>
                <p className="text-sm">The row shows the stripes.</p>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </div>
      </Example>
      <Example
        title="Tab row with a glider"
        description="A glider box paints the selected folder. Its place counts the parts of the row before and after the strip, so beside a button, the panel keeps its round corner, like without a glider. The boxes show the first tab selected after a button, the last tab of a stretched strip selected before a button, the first tab selected after a button with an adaptive folder curve, whose box keeps the full curve of the tab, a row whose name before the strip folds to no width when you hide it, two rows that show a button before the strip while the sidebar is closed, one with a tab list of fixed width, a row that ends with the item count of the selected tab, and a row with an export button only for Billing. While the name folds, the corner of the panel follows the first tab to the edge of the panel, even during a travel of the box. The button that mounts before the strip rounds the corner, and neither the count that loads during the slow travel of the box nor the export button that mounts with the selection stops it."
        wide
        code={`
          <Tabs>
            <TabRow>
              <span className="grid grid-cols-[1fr] transition-[grid-template-columns]">
                …
              </span>
              <TabList>
                <Tab separator>Quotes</Tab>
                <Tab separator>Billing</Tab>
                <Tab separator>Support</Tab>
                <Glider />
              </TabList>
              <div className="grow" />
              <TabRowButton aria-label="Hide name" aria-pressed={folded}>
                …
              </TabRowButton>
            </TabRow>
            <TabPanels>
              <TabPanel single>
                …
              </TabPanel>
            </TabPanels>
          </Tabs>
        `}
      >
        <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(min(26rem,100%),1fr))] items-start gap-4">
          <TabRowTabs name="Tab row glider" glider />
          <TabRowTabs
            name="Tab row glider stretch"
            selected={2}
            stretch
            glider
          />
          <TabRowTabs
            name="Tab row glider adapt"
            glider
            tabsProps={{ $folderCurve: "adapt" }}
          />
          <TabRowFoldTabs name="Tab row glider fold" />
          <TabRowSidebarTabs name="Tab row glider sidebar" />
          <TabRowSidebarTabs name="Tab row glider sidebar fixed" fixedWidth />
          <TabRowStatusTabs name="Tab row glider status" />
          <TabRowExportTabs name="Tab row glider export" />
        </div>
      </Example>
    </ExampleGrid>
  );
}
