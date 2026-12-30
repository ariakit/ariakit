import { matchSorter } from "match-sorter";
import { For, createMemo, createSignal } from "solid-js";
import * as defaultData from "./data.ts";
import { BranchIcon, TagIcon } from "./icons.solid.tsx";
import type { SelectProps } from "./select.solid.tsx";
import {
  Select,
  SelectItem,
  SelectList,
  SelectSeparator,
  SelectTab,
  SelectTabList,
  SelectTabPanel,
} from "./select.solid.tsx";
import "./theme.css";

export default function Example() {
  const [data, setData] = createSignal(defaultData);
  const [tab, setTab] = createSignal<SelectProps["tab"]>("branches");
  const [value, setValue] = createSignal("main");
  const [searchValue, setSearchValue] = createSignal("");
  const values = createMemo(() => {
    const id = tab();
    if (id === "branches" || id === "tags") return data()[id];
    return [];
  });
  const matches = createMemo(() => {
    if (!searchValue()) return values();
    return matchSorter(values(), searchValue());
  });
  const tabIcon = () => (tab() === "branches" ? <BranchIcon /> : <TagIcon />);
  const placeholder = createMemo(() =>
    tab() === "branches" ? "Find or create a branch..." : "Find a tag...",
  );

  const canAddBranch = createMemo(
    () =>
      !!searchValue() &&
      !matches().includes(searchValue()) &&
      tab() === "branches",
  );

  const customItem = () =>
    canAddBranch() && (
      <>
        {!!matches().length && <SelectSeparator />}
        <SelectItem
          icon={<BranchIcon />}
          value={searchValue()}
          onClick={() => {
            setData((data) => ({
              ...data,
              branches: [...data.branches, searchValue()],
            }));
          }}
        >
          Create branch <strong>{searchValue()}</strong> from{" "}
          <strong>{value()}</strong>
        </SelectItem>
      </>
    );

  const empty = () =>
    !matches().length && <div class="py-6 text-center">No matches found</div>;

  return (
    <div class="flex max-w-full flex-wrap justify-center gap-2">
      <Select
        label={(props) => (
          <div {...props} hidden>
            Select
          </div>
        )}
        icon={tabIcon()}
        value={value()}
        setValue={setValue}
      >
        <SelectList>
          <For each={values()}>{(value) => <SelectItem value={value} />}</For>
        </SelectList>
      </Select>

      <Select
        label={(props) => (
          <div {...props} hidden>
            Select with Combobox
          </div>
        )}
        icon={tabIcon()}
        combobox={(props) => <input {...props} placeholder={placeholder()} />}
        value={value()}
        setValue={setValue}
        onSearch={setSearchValue}
      >
        <SelectList>
          <For each={matches()}>{(value) => <SelectItem value={value} />}</For>
          {customItem() || empty()}
        </SelectList>
      </Select>

      <Select
        label={(props) => (
          <div {...props} hidden>
            Select with Tab
          </div>
        )}
        icon={tabIcon()}
        tab={tab()}
        setTab={setTab}
        value={value()}
        setValue={setValue}
      >
        <SelectTabList>
          <SelectTab id="branches">Branches</SelectTab>
          <SelectTab id="tags">Tags</SelectTab>
        </SelectTabList>
        <SelectTabPanel>
          <SelectList>
            <For each={values()}>{(value) => <SelectItem value={value} />}</For>
          </SelectList>
        </SelectTabPanel>
      </Select>

      <Select
        label={(props) => (
          <div {...props} hidden>
            Select with Combobox and Tab
          </div>
        )}
        icon={tabIcon()}
        heading="Switch branches/tags"
        combobox={(props) => <input {...props} placeholder={placeholder()} />}
        tab={tab()}
        setTab={setTab}
        value={value()}
        setValue={setValue}
        onSearch={setSearchValue}
      >
        <SelectTabList>
          <SelectTab id="branches">Branches</SelectTab>
          <SelectTab id="tags">Tags</SelectTab>
        </SelectTabList>
        <SelectTabPanel>
          <SelectList>
            <For each={matches()}>
              {(value) => <SelectItem value={value} />}
            </For>
            {customItem() || empty()}
          </SelectList>
        </SelectTabPanel>
      </Select>
    </div>
  );
}
