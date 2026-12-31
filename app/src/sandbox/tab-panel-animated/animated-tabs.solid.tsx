/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import { cx } from "clava";
import { createMemo, createUniqueId } from "solid-js";

export { Tab, TabList, TabProvider } from "@ariakit/solid";

export function TabPanel(props: Ariakit.TabPanelProps) {
  const tab = Ariakit.useTabContext();
  const defaultId = createUniqueId();
  const id = () => props.id || defaultId;

  const tabId = Ariakit.useStoreState(
    tab?.panels,
    ["items"],
    () => props.tabId ?? tab?.panels.item(id())?.tabId,
  );

  const selectedId = Ariakit.useStoreState(tab, "selectedId");
  const selection = createMemo<{
    current?: string | null;
    previous?: string | null;
  }>((previous) => ({
    current: selectedId(),
    previous: previous?.current,
  }));

  return (
    <Ariakit.TabPanel
      {...props}
      id={id()}
      data-was-open={(tabId() && selection().previous === tabId()) || undefined}
      class={cx(
        "w-96 max-w-full p-4 transition-[opacity,translate] duration-300 motion-reduce:[transition:none] [:has(>[data-was-open])>&]:opacity-0 [:has(>[data-was-open])>&]:[translate:-100%] [:is([data-was-open],[data-open])~&]:[translate:100%] [&:not([data-open])]:absolute [&:not([data-open])]:top-0 data-enter:![translate:0] data-enter:!opacity-100",
        props.class,
      )}
    />
  );
}
