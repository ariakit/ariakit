import { Button } from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { createMemo, createSignal, For } from "solid-js";
import {
  CommandMenu,
  CommandMenuGroup,
  CommandMenuInput,
  CommandMenuItem,
  CommandMenuList,
} from "./command-menu.solid.tsx";
import type { Command } from "./commands.solid.tsx";
import {
  allItems,
  applications,
  commands,
  suggestions,
} from "./commands.solid.tsx";
import "./style.css";

function search(value: string): Record<string, Command[]> {
  if (!value) {
    return {
      Suggestions: suggestions,
      Commands: commands.filter((item) => !suggestions.includes(item)),
      Apps: applications.filter((item) => !suggestions.includes(item)),
    };
  }
  const keys = ["name", "title"];
  const results = matchSorter(allItems, value, { keys });
  if (!results.length) return {};
  return { Results: results };
}

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [searchValue, setSearchValue] = createSignal("");
  const matchEntries = createMemo(() => Object.entries(search(searchValue())));
  return (
    <>
      <Button class="button" onClick={() => setOpen(true)}>
        Open Command Menu
      </Button>

      <CommandMenu
        aria-label="Command Menu"
        open={open()}
        onOpenChange={setOpen}
        onSearch={setSearchValue}
      >
        <CommandMenuInput placeholder="Search for apps and commands..." />
        <CommandMenuList>
          {!matchEntries().length && (
            <div class="no-results">No results found</div>
          )}
          <For each={matchEntries()}>
            {([group, items]) => (
              <CommandMenuGroup label={group}>
                <For each={items}>
                  {(item) => (
                    <CommandMenuItem id={item.name}>
                      {item.icon && (
                        <span class="item-icon" aria-hidden="true">
                          <item.icon />
                        </span>
                      )}
                      {item.title}
                      {item.extension?.title && (
                        <span class="item-group" aria-hidden="true">
                          {item.extension?.title}
                        </span>
                      )}
                      <span class="item-type" aria-hidden="true">
                        {item.extension ? "Command" : "Application"}
                      </span>
                    </CommandMenuItem>
                  )}
                </For>
              </CommandMenuGroup>
            )}
          </For>
        </CommandMenuList>
      </CommandMenu>
    </>
  );
}
