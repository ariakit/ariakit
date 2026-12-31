import * as Ariakit from "@ariakit/solid";
import { createSignal } from "solid-js";
import "./style.css";

const tabCount = 200;
const tabs = Array.from({ length: tabCount }, (_, index) => {
  const number = index + 1;
  return { id: `tab-${number}`, label: `Tab ${number}` };
});

function TabFixture() {
  return (
    <Ariakit.TabProvider defaultSelectedId="tab-1">
      <Ariakit.TabList aria-label="Items" class="tab-list">
        {tabs.map((tab) => (
          <Ariakit.Tab id={tab.id} class="tab">
            {tab.label}
          </Ariakit.Tab>
        ))}
      </Ariakit.TabList>
      <div class="panels">
        {tabs.map((tab) => (
          <Ariakit.TabPanel tabId={tab.id} class="panel">
            Content for {tab.label}
          </Ariakit.TabPanel>
        ))}
      </div>
    </Ariakit.TabProvider>
  );
}

export default function Example() {
  const [mounted, setMounted] = createSignal(false);
  return (
    <div class="root">
      <Ariakit.Button class="button" onClick={() => setMounted(true)}>
        Mount tabs
      </Ariakit.Button>
      {mounted() ? <TabFixture /> : null}
    </div>
  );
}
