/**
 * @license
 * This file is part of Ariakit Plus. For the full license, see
 * https://ariakit.com/plus/license
 */
import * as Ariakit from "@ariakit/solid";
import { clsx } from "clsx";
import { createMemo, createUniqueId } from "solid-js";

export { TabProvider } from "@ariakit/solid";

export function TabList(props: Ariakit.TabListProps) {
  return <Ariakit.TabList {...props} class={clsx("tab-list", props.class)} />;
}

export function Tab(props: Ariakit.TabProps) {
  return <Ariakit.Tab {...props} class={clsx("tab", props.class)} />;
}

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
      class={clsx("tab-panel", props.class)}
    />
  );
}
