import groupBy from "lodash-es/groupBy.js";
import { matchSorter } from "match-sorter";
import { createMemo, createSignal, createUniqueId, For } from "solid-js";
import {
  Combobox,
  ComboboxItem,
  ComboboxPanel,
  ComboboxPopover,
  ComboboxProvider,
  ComboboxTab,
  ComboboxTabList,
} from "./combobox.solid.tsx";
import { flatPages, pages } from "./pages.ts";
import "./style.css";

const categories = ["All", ...Object.keys(pages)];

function getTabId(category: string, prefix: string) {
  return `${prefix}/${category}`;
}

function getCategory(tabId: string, prefix: string) {
  return tabId.replace(`${prefix}/`, "");
}

export default function Example() {
  const prefix = createUniqueId();
  const [searchValue, setSearchValue] = createSignal("");
  const [tabId, setTabId] = createSignal(getTabId("Components", prefix));

  const matches = createMemo(() => {
    const keys = ["label", "path"];
    const allMatches = matchSorter(flatPages, searchValue(), { keys });
    const groups = groupBy(allMatches, "category");
    groups.All = allMatches;
    return groups;
  });

  const currentPages = createMemo(
    () => matches()[getCategory(tabId(), prefix)] || [],
  );

  return (
    <ComboboxProvider
      defaultTabId={tabId()}
      onTabChange={setTabId}
      onSearch={setSearchValue}
    >
      <Combobox placeholder="Search pages" />
      <ComboboxPopover aria-label="Pages">
        <ComboboxTabList aria-label="Categories">
          {categories.map((category) => {
            const count = () => matches()[category]?.length || 0;
            return (
              <ComboboxTab id={getTabId(category, prefix)} disabled={!count()}>
                {category} <span class="count">{count()}</span>
              </ComboboxTab>
            );
          })}
        </ComboboxTabList>
        <ComboboxPanel>
          {!currentPages().length && (
            <div class="no-results">
              No pages found for &quot;<strong>{searchValue()}</strong>
              &quot;
            </div>
          )}
          <For each={currentPages()}>
            {(page) => (
              <ComboboxItem
                render={(props) => (
                  <a
                    {...props}
                    href={page.path}
                    target="_blank"
                    rel="noreferrer"
                  />
                )}
              >
                {page.label}
              </ComboboxItem>
            )}
          </For>
        </ComboboxPanel>
      </ComboboxPopover>
    </ComboboxProvider>
  );
}
