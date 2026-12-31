import * as ak from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { tab, tabList } from "@ariakit/ui/styles/tabs";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

function Workspace(props: { name: string; direct?: boolean }) {
  const files = `${props.name}-files`;
  const activity = `${props.name}-activity`;
  const home = ak.createTabStore({ defaultSelectedId: files });
  const work = ak.createTabStore({
    defaultSelectedId: activity,
    orientation: "vertical",
  });
  const [working, setWorking] = createSignal(false);
  const current = () => (working() ? work : home);
  const store = props.direct
    ? ak.createTabStore({
        get store() {
          return current();
        },
      })
    : undefined;
  const selected = ak.useStoreState(store, "selectedId");

  const contents = () => (
    <>
      <ak.TabList {...styles(tabList)} store={store} aria-label="Workspace">
        <ak.Tab {...styles(tab)} id={files}>
          Files
        </ak.Tab>
        <ak.Tab {...styles(tab)} id={activity}>
          Activity
        </ak.Tab>
      </ak.TabList>
      {store ? (
        <ak.TabPanel store={store} tabId={selected()}>
          {selected() === files ? "Recent files" : "Recent activity"}
        </ak.TabPanel>
      ) : (
        <>
          <ak.TabPanel>Recent files</ak.TabPanel>
          <ak.TabPanel>Recent activity</ak.TabPanel>
        </>
      )}
    </>
  );
  return (
    <section aria-label={props.name}>
      <ak.Button {...styles(button)} onClick={() => setWorking(!working())}>
        {working() ? "Home" : "Work"}
      </ak.Button>
      {store ? (
        contents()
      ) : (
        <ak.TabProvider store={current()}>{contents()}</ak.TabProvider>
      )}
    </section>
  );
}

export default function Example() {
  return (
    <div class="grid gap-4">
      <Workspace name="Provider" />
      <Workspace name="Direct" direct />
    </div>
  );
}
