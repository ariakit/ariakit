import { Button } from "@ariakit/solid";
import groupBy from "lodash-es/groupBy.js";
import { matchSorter } from "match-sorter";
import { createUniqueId, createMemo, createSignal, For } from "solid-js";
import {
  CommandMenu,
  CommandMenuFooter,
  CommandMenuGrid,
  CommandMenuGroup,
  CommandMenuInput,
  CommandMenuItem,
  CommandMenuList,
  CommandMenuTab,
  CommandMenuTabList,
  CommandMenuTabPanel,
} from "./command-menu.solid.tsx";
import { flatPages, pages } from "./pages.ts";
import "./theme.css";

export default function Example() {
  return (
    <div class="flex gap-2 justify-center flex-wrap">
      <Simple />
      <WithTabs cols={1} />
      <WithTabs cols={2} />
      <WithTabs cols={3} />
    </div>
  );
}

const categories = ["All", ...Object.keys(pages)];

function getCategoryId(category: string, prefix: string) {
  return `${prefix}/${category}`;
}

function getCategoryLabel(tabId: string, prefix: string) {
  return tabId.replace(`${prefix}/`, "");
}

function Simple() {
  const [open, setOpen] = createSignal(false);
  const [searchValue, setSearchValue] = createSignal("");

  const currentPages = createMemo(() => {
    if (!searchValue()) return flatPages;
    return matchSorter(flatPages, searchValue(), { keys: ["label", "path"] });
  });

  return (
    <>
      <Button class="ak-button ak-button-default" onClick={() => setOpen(true)}>
        Simple
      </Button>
      <CommandMenu
        aria-label="Command Menu"
        open={open()}
        setOpen={setOpen}
        onSearch={setSearchValue}
      >
        <CommandMenuInput placeholder="Search pages..." />
        <CommandMenuList empty={!currentPages().length}>
          <For each={currentPages()}>
            {(page) => (
              <CommandMenuItem
                render={(attrs) => <a {...attrs} href={page.path} />}
              >
                <span class="truncate">{page.label}</span>
              </CommandMenuItem>
            )}
          </For>
        </CommandMenuList>
        <CommandMenuFooter />
      </CommandMenu>
    </>
  );
}

function WithTabs({ cols = 1 }: { cols?: number }) {
  const prefix = createUniqueId();

  const allLabel = "All";
  const allId = getCategoryId(allLabel, prefix);

  const [open, setOpen] = createSignal(false);
  const [searchValue, setSearchValue] = createSignal("");
  const [tabId, setTabId] = createSignal(allId);
  const allMatches = createMemo(() =>
    searchValue()
      ? matchSorter(flatPages, searchValue(), { keys: ["label", "path"] })
      : flatPages,
  );
  const groupMatches = createMemo(() => groupBy(allMatches(), "category"));
  const selectedPages = () =>
    groupMatches()[getCategoryLabel(tabId(), prefix)] ?? [];

  const renderGrid = (items: typeof flatPages) => (
    <CommandMenuGrid cols={cols}>
      <For each={items}>
        {(page, index) => (
          <CommandMenuItem
            index={index()}
            render={(attrs) => <a {...attrs} href={page.path} />}
          >
            <span class="truncate">{page.label}</span>
          </CommandMenuItem>
        )}
      </For>
    </CommandMenuGrid>
  );

  return (
    <>
      <Button class="ak-button ak-button-default" onClick={() => setOpen(true)}>
        With Tabs{cols > 1 ? ` (${cols} columns)` : ""}
      </Button>
      <CommandMenu
        aria-label="Command Menu"
        open={open()}
        setOpen={setOpen}
        onSearch={setSearchValue}
        defaultTab={tabId()}
        onTabChange={setTabId}
      >
        <CommandMenuInput placeholder="Search pages..." />
        <CommandMenuTabList aria-label="Categories">
          <For each={categories}>
            {(label) => {
              const count = () =>
                label === allLabel
                  ? allMatches().length
                  : (groupMatches()[label]?.length ?? 0);
              return (
                <CommandMenuTab
                  id={getCategoryId(label, prefix)}
                  disabled={!count()}
                >
                  {label} ({count()})
                </CommandMenuTab>
              );
            }}
          </For>
        </CommandMenuTabList>
        <CommandMenuTabPanel>
          <CommandMenuList
            class="flex flex-col gap-4"
            empty={
              tabId() === allId ? !allMatches().length : !selectedPages().length
            }
          >
            {tabId() === allId ? (
              <For each={Object.entries(groupMatches())}>
                {([category, items]) => (
                  <CommandMenuGroup label={category}>
                    {renderGrid(items)}
                  </CommandMenuGroup>
                )}
              </For>
            ) : (
              renderGrid(selectedPages())
            )}
          </CommandMenuList>
        </CommandMenuTabPanel>
        <CommandMenuFooter />
      </CommandMenu>
    </>
  );
}
